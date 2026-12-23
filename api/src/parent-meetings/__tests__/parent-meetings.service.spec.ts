import { ParentMeetingsService } from "../parent-meetings.service";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const director = { userId: "dir", permissions: ["manage:all:Citation"] } as any;
const advisor = {
  userId: "ase",
  permissions: ["read:own:Enrollment"],
} as any;
const tutor = { userId: "tut", permissions: ["read:own:Guardian"] } as any;

const meeting = (extra: object = {}) => ({
  id: "m1",
  academicYearId: "y",
  title: "Entrega de notas",
  topics: null,
  date: d("2026-06-04"),
  time: "18:00",
  place: "Salón de actos",
  byClassroom: true,
  classrooms: [{ classroomId: "c1" }],
  cancelledAt: null,
  createdById: "dir",
  createdBy: { fullName: "Directora" },
  replies: [] as object[],
  ...extra,
});
const dto = {
  title: "Entrega de notas",
  date: "2026-06-04",
  time: "18:00",
  place: "Aula 3",
  classroomIds: ["c1"],
};

describe("ParentMeetingsService", () => {
  let prisma: any;
  let createInBatches: jest.Mock;
  let service: ParentMeetingsService;
  const at = (iso: string) =>
    jest.useFakeTimers({
      now: new Date(iso),
      doNotFake: ["nextTick", "setImmediate"],
    });
  const flush = () => new Promise((r) => setImmediate(r));

  beforeEach(() => {
    at("2026-06-01T12:00:00Z");
    const classrooms = [{ id: "c1" }, { id: "c2" }];
    prisma = {
      academicYear: {
        findFirst: jest.fn().mockResolvedValue({ id: "y", year: 2026 }),
      },
      classroom: {
        // El asesor solo tiene c1.
        findMany: jest.fn(({ where }) =>
          Promise.resolve(where.advisorId ? [classrooms[0]] : classrooms),
        ),
      },
      parentMeeting: {
        findUnique: jest.fn().mockResolvedValue(meeting()),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue(meeting()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      parentMeetingReply: { upsert: jest.fn().mockResolvedValue({}) },
      enrollment: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(1),
      },
      guardian: { findFirst: jest.fn().mockResolvedValue({ id: "g1" }) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: "tut" }]) },
    };
    createInBatches = jest.fn().mockResolvedValue(1);
    service = new ParentMeetingsService(prisma, { createInBatches } as any);
  });
  afterEach(() => jest.useRealTimers());

  it("convoca y avisa a los tutores del curso", async () => {
    await service.create(dto, director);
    await flush();
    expect(prisma.parentMeeting.create.mock.calls[0][0].data).toMatchObject({
      byClassroom: true,
      classrooms: { create: [{ classroomId: "c1" }] },
    });
    expect(createInBatches.mock.calls[0][0]).toEqual([
      {
        userId: "tut",
        dto: expect.objectContaining({
          type: "ACTION_REQUIRED",
          message:
            "Entrega de notas: jueves 4 de junio, 18:00, en Salón de actos. Confirma en «Avisos» si asistirás.",
        }),
      },
    ]);
  });

  it("el asesor solo convoca a su curso, nunca a todo el colegio", async () => {
    await expect(
      service.create({ ...dto, classroomIds: ["c2"] }, advisor),
    ).rejects.toThrow("curso que asesoras");
    await expect(
      service.create({ ...dto, classroomIds: [] }, advisor),
    ).rejects.toThrow("curso que asesoras");
    await expect(service.create(dto, advisor)).resolves.toEqual({ id: "m1" });
  });

  it("rechaza fechas inexistentes, pasadas o de otra gestión", async () => {
    const on = (date: string, time = "18:00") =>
      service.create({ ...dto, date, time }, director);
    await expect(on("2026-06-31")).rejects.toThrow("no es válida");
    await expect(on("2027-02-10")).rejects.toThrow("gestión 2026");
    // Son las 08:00 en Bolivia.
    await expect(on("2026-06-01", "08:00")).rejects.toThrow("ya pasaron");
    await expect(on("2026-06-01", "08:01")).resolves.toBeDefined();
  });

  it("cuenta por familia: basta un tutor que asista", async () => {
    prisma.parentMeeting.findMany.mockResolvedValue([
      meeting({
        replies: [
          { guardianId: "mama", attending: true, attended: true },
          { guardianId: "papa", attending: false, attended: false },
          { guardianId: "tio", attending: false, attended: false },
        ],
      }),
    ]);
    const family = (classroomId: string, ...ids: string[]) => ({
      classroomId,
      student: { guardians: ids.map((guardianId) => ({ guardianId })) },
    });
    prisma.enrollment.findMany.mockResolvedValue([
      family("c1", "mama", "papa"),
      family("c1", "tio"),
      family("c1"),
      family("c2", "otra"),
    ]);
    const { meetings } = await service.list(director);
    expect(meetings[0].totals).toEqual({
      families: 3,
      YES: 1,
      NO: 1,
      PENDING: 1,
      attended: 1,
    });
  });

  it("el asesor no ve reuniones de otros cursos ni cancela las ajenas", async () => {
    await expect(service.cancel("m1", advisor)).rejects.toThrow("Dirección");
    prisma.parentMeeting.findUnique.mockResolvedValue(
      meeting({ classrooms: [{ classroomId: "c2" }] }),
    );
    await expect(service.detail("m1", advisor)).rejects.toThrow("no existe");
    // Un docente que no asesora tampoco ve las de todo el colegio.
    prisma.classroom.findMany.mockResolvedValue([]);
    prisma.parentMeeting.findUnique.mockResolvedValue(
      meeting({ byClassroom: false, classrooms: [] }),
    );
    await expect(service.detail("m1", advisor)).rejects.toThrow("no existe");
  });

  it("la asistencia se marca desde el día de la reunión", async () => {
    const mark = { guardianId: "g1", attended: true };
    await expect(service.setAttendance("m1", mark, advisor)).rejects.toThrow(
      "desde el día",
    );
    at("2026-06-04T12:00:00Z");
    await service.setAttendance("m1", mark, advisor);
    expect(prisma.parentMeetingReply.upsert.mock.calls[0][0].update).toEqual({
      attended: true,
    });
    prisma.enrollment.count.mockResolvedValue(0);
    await expect(service.setAttendance("m1", mark, advisor)).rejects.toThrow(
      "no está convocado",
    );
  });

  it("el tutor responde hasta que empieza, y no si se canceló o no lo convocaron", async () => {
    const yes = { attending: true, comment: "" };
    await service.reply("m1", yes, tutor);
    expect(
      prisma.parentMeetingReply.upsert.mock.calls[0][0].update,
    ).toMatchObject({ attending: true, comment: null });
    at("2026-06-04T22:00:00Z");
    await expect(service.reply("m1", yes, tutor)).rejects.toThrow("ya empezó");
    at("2026-06-01T12:00:00Z");
    prisma.parentMeeting.findUnique.mockResolvedValue(
      meeting({ cancelledAt: new Date() }),
    );
    await expect(service.reply("m1", yes, tutor)).rejects.toThrow("cancelada");
    prisma.guardian.findFirst.mockResolvedValue(null);
    await expect(service.reply("m1", yes, tutor)).rejects.toThrow(
      "No estás convocado",
    );
  });

  it("una sola tarjeta por reunión, con los hijos convocados", async () => {
    prisma.enrollment.findMany.mockResolvedValue([
      { classroomId: "c1", academicYearId: "y", student: { names: "Ana Luz" } },
      { classroomId: "c2", academicYearId: "y", student: { names: "Beto" } },
    ]);
    prisma.parentMeeting.findMany.mockResolvedValue([
      meeting(),
      meeting({ id: "m2", byClassroom: false, classrooms: [] }),
      meeting({ id: "m3", classrooms: [{ classroomId: "c9" }] }),
    ]);
    const mine = await service.mine(tutor);
    expect(mine.map((m) => [m.id, m.children])).toEqual([
      ["m1", ["Ana"]],
      ["m2", ["Ana", "Beto"]],
    ]);
  });
});
