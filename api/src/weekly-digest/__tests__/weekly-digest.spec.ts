import { WeeklyDigestService } from "../weekly-digest.service";
import { weeklyMessage } from "../weekly-message";

const child = { names: "ANA MARIA", days: [], newGrades: 0, notDelivered: 0 };

describe("Texto del resumen semanal", () => {
  it("una línea por hijo, con singular correcto", () => {
    expect(
      weeklyMessage([
        { ...child, days: ["PRESENT", "PRESENT"], newGrades: 2 },
        {
          names: "Luis",
          days: ["ABSENT", "LATE", "ESCAPE", "EXCUSED"],
          newGrades: 1,
          notDelivered: 1,
        },
      ]),
    ).toBe(
      "Ana: 0 faltas, 2 notas nuevas.\nLuis: 1 falta, faltó a algunas clases 1 día, 1 atraso, 1 licencia, 1 nota nueva, 1 actividad sin entregar.",
    );
  });

  it("sin clases ni novedades no hay aviso, y no inventa faltas", () => {
    expect(weeklyMessage([child])).toBeNull();
    expect(weeklyMessage([{ ...child, newGrades: 1 }])).toBe(
      "Ana: 1 nota nueva.",
    );
  });

  it("distingue a los hermanos con el mismo primer nombre", () => {
    expect(
      weeklyMessage([
        { ...child, days: ["PRESENT"] },
        { ...child, names: "ANA LUISA", days: ["PRESENT"] },
      ]),
    ).toBe("Ana Maria: 0 faltas.\nAna Luisa: 0 faltas.");
  });
});

describe("Envío del resumen semanal", () => {
  let row: any;
  let prisma: any;
  let createInBatches: jest.Mock;
  let service: WeeklyDigestService;
  const at = (iso: string) => jest.setSystemTime(new Date(iso));
  const audit = (gradeId: string, from: string | null, to: string) => ({
    gradeId,
    oldScores: from && { status: from },
    newScores: { status: to },
    grade: { enrollmentId: "e1" },
  });

  beforeEach(() => {
    jest.useFakeTimers();
    at("2026-06-12T22:00:00Z"); // viernes 18:00 en La Paz
    row = {
      id: "default",
      enabled: true,
      weekday: 5,
      time: "18:00",
      lastSentAt: null,
    };
    prisma = {
      weeklyDigestSettings: {
        upsert: jest.fn(() => Promise.resolve({ ...row })),
        update: jest.fn(({ data }) =>
          Promise.resolve(Object.assign(row, data)),
        ),
        updateMany: jest.fn(({ where, data }) => {
          if (row.lastSentAt && row.lastSentAt >= where.OR[1].lastSentAt.lt)
            return Promise.resolve({ count: 0 });
          row.lastSentAt = data.lastSentAt;
          return Promise.resolve({ count: 1 });
        }),
      },
      user: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: "u1",
            guardian: {
              students: [
                { student: { names: "ANA", enrollments: [{ id: "e1" }] } },
                { student: { names: "EGRESADO", enrollments: [] } },
              ],
            },
          },
        ]),
      },
      attendanceRecord: {
        findMany: jest.fn().mockResolvedValue([
          {
            enrollmentId: "e1",
            date: new Date("2026-06-10"),
            status: "ABSENT",
            classPeriod: { order: 1 },
          },
          {
            enrollmentId: "e1",
            date: new Date("2026-06-10"),
            status: "ABSENT",
            classPeriod: { order: 2 },
          },
        ]),
      },
      continuousAssessmentScore: {
        findMany: jest.fn().mockResolvedValue([
          { enrollmentId: "e1", status: "DELIVERED" },
          { enrollmentId: "e1", status: "EXEMPT" },
        ]),
      },
      gradeAudit: {
        findMany: jest.fn().mockResolvedValue([
          audit("g1", "DRAFT", "PUBLISHED"),
          audit("g1", "DRAFT", "PUBLISHED"), // la despublicó y volvió a publicar
          audit("g2", "PUBLISHED", "PUBLISHED"), // corrección
          audit("g3", null, "DRAFT"),
        ]),
      },
    };
    createInBatches = jest.fn((n: unknown[]) => Promise.resolve(n.length));
    service = new WeeklyDigestService(prisma, { createInBatches } as any);
  });
  afterEach(() => jest.useRealTimers());

  it("cuenta días (no periodos) y solo las notas que recién se ven", async () => {
    expect(await service.sendWhenDue()).toBe(1);
    expect(createInBatches.mock.calls[0][0]).toMatchObject([
      {
        userId: "u1",
        dto: {
          category: "ACADEMIC",
          message: "Ana: 1 falta, 2 notas nuevas.",
        },
      },
    ]);
    expect(prisma.user.findMany.mock.calls[0][0].where).toMatchObject({
      status: "ACTIVE",
      role: { name: "PADRE" },
      weeklyDigestOptOut: null,
    });
    expect(
      prisma.attendanceRecord.findMany.mock.calls[0][0].where.date,
    ).toEqual({ gte: new Date("2026-06-08"), lte: new Date("2026-06-12") });
  });

  it("sale una vez por semana aunque cambien el día, y sigue desde el anterior", async () => {
    await service.sendWhenDue();
    row.weekday = 0;
    at("2026-06-14T22:00:00Z");
    expect(await service.sendWhenDue()).toBe(0);
    at("2026-06-21T22:00:00Z");
    expect(await service.sendWhenDue()).toBe(1);
    expect(prisma.gradeAudit.findMany.mock.calls[1][0].where.createdAt).toEqual(
      {
        gte: new Date("2026-06-12T22:00:00Z"),
        lt: new Date("2026-06-21T22:00:00Z"),
      },
    );
  });

  it("no sale otro día, a otra hora ni apagado", async () => {
    at("2026-06-11T22:00:00Z");
    expect(await service.sendWhenDue()).toBe(0);
    at("2026-06-12T21:55:00Z");
    expect(await service.sendWhenDue()).toBe(0);
    at("2026-06-13T00:05:00Z");
    expect(await service.sendWhenDue()).toBe(0);
    at("2026-06-12T22:00:00Z");
    row.enabled = false;
    expect(await service.sendWhenDue()).toBe(0);
    expect(row.lastSentAt).toBeNull();
  });

  it("si falla el cálculo, lo intenta de nuevo", async () => {
    jest.spyOn(service["logger"], "error").mockImplementation();
    prisma.attendanceRecord.findMany.mockRejectedValueOnce(new Error("caída"));
    expect(await service.sendWhenDue()).toBe(0);
    expect(row.lastSentAt).toBeNull();
    expect(await service.sendWhenDue()).toBe(1);
  });
});
