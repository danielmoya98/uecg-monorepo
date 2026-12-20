import { SystemPermissions as P } from "../../auth/constants/permissions.constant";
import { EarlyAlertsService } from "../early-alerts.service";

const user = (...permissions: string[]) =>
  ({ userId: "u1", email: "", role: "", permissions }) as never;
const DIRECTOR = user(
  P.READ_ALL_STUDENT,
  P.READ_ALL_GRADE,
  P.READ_ALL_ATTENDANCE,
  P.READ_ALL_DISCIPLINE,
);

describe("EarlyAlertsService", () => {
  const day = (d: string, status: string, order = 1) => ({
    enrollmentId: "e1",
    date: new Date(d),
    status,
    classPeriod: { order },
    enrollment: { classroomId: "c1" },
  });
  let followUps: unknown[];
  let prisma: any;
  let service: EarlyAlertsService;

  beforeEach(() => {
    followUps = [];
    prisma = {
      alertSettings: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn(),
      },
      grade: { findMany: jest.fn().mockResolvedValue([]) },
      attendanceRecord: {
        groupBy: jest.fn().mockResolvedValue(
          [1, 2, 3].map((d) => ({
            enrollmentId: "e1",
            date: new Date(`2026-12-0${d}`),
          })),
        ),
        findMany: jest
          .fn()
          .mockResolvedValue([
            day("2026-12-01", "ABSENT"),
            day("2026-12-02", "ABSENT"),
            day("2026-12-03", "ABSENT"),
          ]),
      },
      $queryRaw: jest.fn().mockResolvedValue(
        [1, 2, 3].map((d) => ({
          classroomId: "c1",
          date: new Date(`2026-12-0${d}`),
        })),
      ),
      disciplinaryRecord: {
        findMany: jest.fn().mockResolvedValue([
          {
            title: "Pelea",
            faultType: "GRAVE",
            student: { enrollments: [{ id: "e1" }] },
          },
        ]),
      },
      enrollment: {
        count: jest.fn().mockResolvedValue(1),
        findMany: jest.fn().mockImplementation(({ where }) =>
          Promise.resolve(
            where.id.in.map((id: string) => ({
              id,
              studentId: "s1",
              student: {
                names: "Ana",
                lastNamePaterno: "Ejemplo",
                lastNameMaterno: null,
              },
              classroom: {},
              alertFollowUps: followUps,
            })),
          ),
        ),
      },
      alertFollowUp: { create: jest.fn().mockResolvedValue({ id: "f1" }) },
    };
    service = new EarlyAlertsService(prisma);
  });

  it("junta los motivos del estudiante", async () => {
    const { alerts } = await service.list(DIRECTOR);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      fullName: "Ejemplo Ana",
      level: "URGENT",
      attended: false,
    });
  });

  it("no cuenta el día en que asistió a algún período", async () => {
    prisma.disciplinaryRecord.findMany.mockResolvedValue([]);
    prisma.attendanceRecord.findMany.mockResolvedValue([
      day("2026-12-01", "ABSENT"),
      day("2026-12-02", "ABSENT"),
      day("2026-12-03", "PRESENT", 1),
      day("2026-12-03", "ABSENT", 2),
    ]);
    expect((await service.list(DIRECTOR)).alerts).toEqual([]);
  });

  it("no cuenta los días en que nadie tomó asistencia en el curso", async () => {
    prisma.disciplinaryRecord.findMany.mockResolvedValue([]);
    prisma.$queryRaw.mockResolvedValue([
      { classroomId: "c1", date: new Date("2026-12-01") },
    ]);
    expect((await service.list(DIRECTOR)).alerts).toEqual([]);
  });

  it("solo consulta lo que el rol puede ver y oculta el seguimiento de lo demás", async () => {
    followUps = [
      {
        id: "f1",
        note: "conducta",
        covered: { SERIOUS_FAULT: 1, ABSENCES: 3 },
        createdAt: new Date(),
        createdBy: { fullName: "D" },
      },
      {
        id: "f2",
        note: "faltas",
        covered: { ABSENCES: 2 },
        createdAt: new Date(),
        createdBy: { fullName: "D" },
      },
    ];
    const { alerts, sources } = await service.list(
      user(P.READ_ALL_STUDENT, P.READ_ALL_ATTENDANCE),
    );
    expect(sources).toEqual({
      grades: false,
      attendance: true,
      conduct: false,
    });
    expect(prisma.grade.findMany).not.toHaveBeenCalled();
    expect(prisma.disciplinaryRecord.findMany).not.toHaveBeenCalled();
    expect(alerts[0].reasons.map((r) => r.type)).toEqual(["ABSENCES"]);
    expect(alerts[0].followUps.map((f) => f.note)).toEqual(["faltas"]);
    expect(alerts[0].attended).toBe(true);
  });

  it("un seguimiento de hace más de 60 días ya no la da por atendida", async () => {
    followUps = [
      {
        id: "f1",
        note: "x",
        covered: { SERIOUS_FAULT: 1, ABSENCES: 3 },
        createdAt: new Date(Date.now() - 61 * 86_400_000),
        createdBy: { fullName: "D" },
      },
    ];
    const [alert] = (await service.list(DIRECTOR)).alerts;
    expect(alert.attended).toBe(false);
    expect(alert.followUps).toHaveLength(1);
  });

  it("la nota del asesor se ve, pero no da la alerta por atendida", async () => {
    followUps.push({
      id: "n1",
      note: "Conversé con el estudiante",
      covered: {},
      createdAt: new Date(),
      createdBy: { fullName: "Asesor" },
    });
    const [alert] = (await service.list(DIRECTOR)).alerts;
    expect(alert.attended).toBe(false);
    expect(alert.followUps).toHaveLength(1);
    const [partial] = (
      await service.list(user(P.READ_ALL_STUDENT, P.READ_ALL_ATTENDANCE))
    ).alerts;
    expect(partial.followUps).toEqual([]);
  });

  it("guarda el seguimiento con los motivos vistos", async () => {
    await service.addFollowUp("e1", "Se llamó a la madre", DIRECTOR);
    expect(prisma.alertFollowUp.create.mock.calls[0][0].data).toEqual({
      enrollmentId: "e1",
      note: "Se llamó a la madre",
      covered: { ABSENCES: 3, SERIOUS_FAULT: 1 },
      createdById: "u1",
    });
  });

  it("rechaza el seguimiento si ya no hay alerta o no está inscrito", async () => {
    prisma.attendanceRecord.groupBy.mockResolvedValue([]);
    prisma.disciplinaryRecord.findMany.mockResolvedValue([]);
    await expect(service.addFollowUp("e1", "x", DIRECTOR)).rejects.toThrow(
      "ya no está activa",
    );
    prisma.enrollment.count.mockResolvedValue(0);
    await expect(service.addFollowUp("e1", "x", DIRECTOR)).rejects.toThrow(
      "no está inscrito",
    );
  });
});
