import { KINDS, TEMPLATES, unknownVariables } from "../templates";
import { WhatsappMessagesService } from "../whatsapp-messages.service";

const grade = (subject: string, totalScore: number) => ({
  scoreSer: 5,
  scoreSaber: 20,
  scoreHacer: 20,
  scoreAuto: 5,
  totalScore,
  finalScore: null,
  status: "PUBLISHED",
  trimester: { order: 1 },
  teacherAssignment: { subject: { name: subject } },
});
const ALL = { grades: true, attendance: true, conduct: true };

describe("WhatsappMessagesService", () => {
  let prisma: any;
  let sources: typeof ALL;
  let days: { day: string; status: string }[];
  let service: WhatsappMessagesService;
  const drafts = (query = {}) => service.drafts("s1", query, {} as any);
  const messages = async (query = {}) =>
    Object.fromEntries((await drafts(query)).messages.map((m) => [m.kind, m]));

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2026-06-01T12:00:00Z") });
    sources = ALL;
    days = [
      { day: "2026-05-20", status: "ABSENT" },
      { day: "2026-05-21", status: "EXCUSED" },
      { day: "2026-05-22", status: "ABSENT" },
    ];
    prisma = {
      whatsappTemplate: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn(),
        deleteMany: jest.fn(),
      },
      institution: { findFirst: jest.fn().mockResolvedValue({ name: "UECG" }) },
      enrollment: {
        findFirst: jest.fn().mockResolvedValue({
          id: "e1",
          classroomId: "c1",
          academicYearId: "y",
          classroom: { level: "SECUNDARIA", grade: "TERCERO", section: "A" },
          student: {
            names: "Ana",
            lastNamePaterno: "Mamani",
            lastNameMaterno: null,
            guardians: [
              ["g1", "Rosa", "enc:76543210", { status: "ACTIVE" }],
              ["g2", "Luis", null, null],
            ].map(([id, names, phone, user]) => ({
              relationship: "MADRE",
              guardian: {
                id,
                names,
                lastNamePaterno: "Choque",
                lastNameMaterno: null,
                phone,
                user,
              },
            })),
          },
        }),
      },
      parentCitation: {
        findFirst: jest.fn().mockResolvedValue({
          title: "Conducta en clase",
          // 23:30 en Bolivia: en UTC ya es el día siguiente.
          scheduledDate: new Date("2026-06-05T03:30:00Z"),
          location: "Regencia",
        }),
      },
      parentMeeting: {
        findMany: jest.fn().mockResolvedValue([
          {
            title: "Ya empezó",
            date: new Date("2026-06-01"),
            time: "07:00",
            place: "Aula 1",
          },
          {
            title: "Entrega de notas",
            date: new Date("2026-06-04"),
            time: "18:00",
            place: "Salón",
          },
        ]),
      },
      grade: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            grade("Física", 48),
            grade("Arte", 80),
            grade("Química", 40),
          ]),
      },
    };
    service = new WhatsappMessagesService(
      prisma,
      { decrypt: (s: string) => s.replace("enc:", "") } as any,
      {
        sources: () => sources,
        attendanceDays: async () => new Map([["e1", days]]),
      } as any,
    );
  });
  afterEach(() => jest.useRealTimers());

  it("los textos originales solo usan datos que el mensaje llena", () => {
    for (const kind of KINDS)
      expect(unknownVariables(kind, TEMPLATES[kind].body)).toEqual([]);
  });

  it("llena todo menos el tutor, con la hora de Bolivia", async () => {
    const m = await messages();
    for (const { text } of Object.values(m))
      expect(text!.match(/\{[^}]*\}/g)).toEqual(["{tutor}"]);
    expect(m.CITATION.text).toContain(
      'Ana Mamani, de Tercero "A" de Secundaria, el jueves 4 de junio a las 23:30, en Regencia. Motivo: Conducta en clase.',
    );
    expect(m.MEETING.text).toContain(
      "«Entrega de notas», el jueves 4 de junio a las 18:00",
    );
    expect(m.ABSENCES.text).toContain(
      "2 días de falta sin justificar en los últimos 30 días: 20/05 y 22/05.",
    );
    expect(m.GRADES.text).toContain("Química (40) y Física (48)");
    expect(prisma.grade.findMany.mock.calls[0][0].where.status).toEqual({
      not: "DRAFT",
    });
  });

  it("dice por qué un mensaje no se puede usar", async () => {
    prisma.parentCitation.findFirst.mockResolvedValue(null);
    prisma.parentMeeting.findMany.mockResolvedValue([]);
    prisma.grade.findMany.mockResolvedValue([grade("Arte", 80)]);
    days = [];
    const m = await messages();
    for (const kind of ["CITATION", "MEETING", "ABSENCES", "GRADES"])
      expect(m[kind]).toMatchObject({
        text: null,
        missing: expect.any(String),
      });
    expect(m.FREE.text).toContain("Ana Mamani");
  });

  it("omite los mensajes con datos que el rol no puede ver", async () => {
    sources = { grades: false, attendance: false, conduct: false };
    expect(Object.keys(await messages())).toEqual(["MEETING", "FREE"]);
    expect(prisma.grade.findMany).not.toHaveBeenCalled();
    expect(prisma.parentCitation.findFirst).not.toHaveBeenCalled();
  });

  it("entrega el número listo para WhatsApp, o null si no hay", async () => {
    const { guardians } = await drafts();
    expect(guardians.map((g) => [g.fullName, g.whatsapp, g.hasApp])).toEqual([
      ["Rosa Choque", "59176543210", true],
      ["Luis Choque", null, false],
    ]);
  });

  it("busca la citación pedida, siempre del mismo estudiante", async () => {
    await drafts({ citationId: "x" });
    expect(
      prisma.parentCitation.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      id: "x",
      studentId: "s1",
    });
  });

  it("rechaza al estudiante sin inscripción vigente", async () => {
    prisma.enrollment.findFirst.mockResolvedValue(null);
    await expect(drafts()).rejects.toThrow("no está inscrito");
  });

  it("guarda el texto propio y, si es el original, quita el cambio", async () => {
    await service.updateTemplate("FREE", "Hola, {tutor}. ¿Podemos hablar?");
    expect(prisma.whatsappTemplate.upsert).toHaveBeenCalled();
    await service.updateTemplate("FREE", TEMPLATES.FREE.body.trim());
    expect(prisma.whatsappTemplate.deleteMany).toHaveBeenCalledWith({
      where: { kind: "FREE" },
    });
  });

  it("no acepta datos que ese mensaje no llena ni mensajes que no existen", async () => {
    await expect(
      service.updateTemplate("FREE", "Hola, {tutor}: {nota}"),
    ).rejects.toThrow("{nota}");
    await expect(
      service.updateTemplate("OTRO", "Hola, {tutor}"),
    ).rejects.toThrow("no existe");
  });
});
