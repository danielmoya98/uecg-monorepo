import { EventRemindersService } from "../event-reminders.service";
import { SchoolEventsService } from "../school-events.service";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("Recordatorio de la víspera", () => {
  let row: any;
  let prisma: any;
  let closure: any;
  let createInBatches: jest.Mock;
  let service: EventRemindersService;
  const at = (iso: string) => jest.setSystemTime(new Date(iso));
  const event = (
    name: string,
    audience = "ALL",
    time: string | null = null,
  ) => ({
    name,
    audience,
    time,
  });
  const sentTo = (userId: string) =>
    createInBatches.mock.calls[0][0].find((n: any) => n.userId === userId)?.dto;

  beforeEach(() => {
    jest.useFakeTimers();
    at("2026-06-03T22:00:00Z"); // miércoles 18:00 en La Paz
    row = { id: "default", enabled: true, time: "18:00", lastSentOn: null };
    closure = null;
    prisma = {
      eventReminderSettings: {
        upsert: jest.fn(() => Promise.resolve({ ...row })),
        update: jest.fn(({ data }) =>
          Promise.resolve(Object.assign(row, data)),
        ),
        updateMany: jest.fn(({ data }) => {
          if (row.lastSentOn && row.lastSentOn >= data.lastSentOn)
            return Promise.resolve({ count: 0 });
          row.lastSentOn = data.lastSentOn;
          return Promise.resolve({ count: 1 });
        }),
      },
      academicYear: {
        findFirst: jest.fn().mockResolvedValue({
          id: "y",
          startDate: d("2026-02-02"),
          endDate: d("2026-12-11"),
        }),
      },
      schoolEvent: { findMany: jest.fn().mockResolvedValue([]) },
      holiday: { findMany: jest.fn().mockResolvedValue([]) },
      agendaItem: { findMany: jest.fn().mockResolvedValue([]) },
      parentMeeting: { findMany: jest.fn().mockResolvedValue([]) },
      guardian: { findMany: jest.fn().mockResolvedValue([]) },
      continuousAssessmentItem: { findMany: jest.fn().mockResolvedValue([]) },
      calendarSeason: { findMany: jest.fn().mockResolvedValue([]) },
      trimester: { findFirst: jest.fn().mockResolvedValue(null) },
      user: {
        findMany: jest.fn().mockResolvedValue([
          { id: "padre", role: { name: "PADRE" } },
          { id: "docente", role: { name: "DOCENTE" } },
          { id: "portero", role: { name: "PORTERO" } },
        ]),
      },
    };
    createInBatches = jest.fn((n: unknown[]) => Promise.resolve(n.length));
    service = new EventRemindersService(
      prisma,
      { forDay: () => Promise.resolve({ closure: () => closure }) } as any,
      { createInBatches } as any,
    );
  });
  afterEach(() => jest.useRealTimers());

  const holiday = (name: string, iso: string) =>
    prisma.holiday.findMany.mockResolvedValue([
      { id: "h", name, date: d(iso), academicYearId: "y", isRecurring: false },
    ]);

  it("avisa un evento una sola vez y solo a quien le toca", async () => {
    prisma.schoolEvent.findMany.mockResolvedValue([
      event("Entrega de boletines", "FAMILIES", "18:30"),
    ]);
    expect(await service.sendWhenDue()).toBe(1);
    expect(sentTo("padre")).toMatchObject({
      title: "Mañana: Entrega de boletines",
      message: "Jueves 4 de junio: 18:30.",
      category: "NOTICE",
    });
    expect(sentTo("docente")).toBeUndefined();
    at("2026-06-03T22:05:00Z");
    expect(await service.sendWhenDue()).toBe(0);
    expect(prisma.schoolEvent.findMany.mock.calls[0][0].where.date).toEqual(
      d("2026-06-04"),
    );
  });

  it("junta todo lo de mañana en un solo aviso", async () => {
    holiday("Corpus Christi", "2026-06-04");
    prisma.schoolEvent.findMany.mockResolvedValue([
      event("Reunión", "TEACHERS"),
    ]);
    prisma.trimester.findFirst.mockResolvedValue({ name: "PRIMER_TRIMESTRE" });
    await service.sendWhenDue();
    expect(sentTo("docente")).toMatchObject({
      title: "Mañana, jueves 4 de junio",
      message:
        "• No hay clases (Corpus Christi)\n• Termina el primer trimestre\n• Reunión",
    });
    expect(sentTo("portero")).toMatchObject({
      title: "Mañana no hay clases",
      message: "Jueves 4 de junio: Corpus Christi.",
    });
  });

  it("recuerda la reunión de padres solo a los tutores convocados", async () => {
    prisma.parentMeeting.findMany.mockResolvedValue([
      {
        id: "m",
        academicYearId: "y",
        title: "Entrega de notas",
        time: "18:00",
        place: "Salón",
        byClassroom: false,
        classrooms: [],
        replies: [{ guardianId: "g2" }],
      },
    ]);
    prisma.guardian.findMany.mockResolvedValue([{ id: "g1" }]);
    const guardian = (id: string) => ({
      id,
      role: { name: "PADRE" },
      guardian: { id, students: [] },
    });
    prisma.user.findMany.mockResolvedValue([guardian("g1"), guardian("g2")]);
    expect(await service.sendWhenDue()).toBe(1);
    expect(sentTo("g1")).toMatchObject({
      title: "Mañana: reunión de padres, Entrega de notas",
      message: "Jueves 4 de junio: 18:00, Salón.",
    });
    expect(prisma.guardian.findMany.mock.calls[0][0].where.id).toEqual({
      notIn: ["g2"],
    });
  });

  it("a cada familia, los exámenes y entregas de su curso", async () => {
    const course = (classroomId: string, name: string) => ({
      classroomId,
      subject: { name },
    });
    prisma.agendaItem.findMany.mockResolvedValue([
      {
        kind: "EXAM",
        title: "Fracciones",
        teacherAssignment: course("c1", "Matemática"),
        submissions: [],
      },
    ]);
    prisma.continuousAssessmentItem.findMany.mockResolvedValue([
      {
        title: "Maqueta",
        teacherAssignment: course("c2", "Ciencias"),
        scores: [{ enrollmentId: "e3" }],
      },
    ]);
    const enrolled = (id: string, classroomId: string) => ({
      enrollments: [{ id, classroomId }],
    });
    prisma.user.findMany.mockResolvedValue([
      {
        id: "alumno",
        role: { name: "ESTUDIANTE" },
        student: enrolled("e1", "c1"),
      },
      {
        id: "entrego",
        role: { name: "ESTUDIANTE" },
        student: enrolled("e3", "c2"),
      },
      {
        id: "madre",
        role: { name: "PADRE" },
        guardian: {
          students: [
            { student: { names: "Ana Luz", ...enrolled("e1", "c1") } },
            { student: { names: "Beto", ...enrolled("e2", "c2") } },
          ],
        },
      },
      { id: "docente", role: { name: "DOCENTE" } },
    ]);
    expect(await service.sendWhenDue()).toBe(2);
    expect(sentTo("alumno")).toMatchObject({
      title: "Mañana: Examen de Matemática",
      message: "Jueves 4 de junio: Fracciones.",
    });
    expect(sentTo("madre").message).toBe(
      "• Ana: Examen de Matemática (Fracciones)\n• Beto: Entrega de Ciencias (Maqueta)",
    );
  });

  it("un feriado en fin de semana o dentro de un descanso no se avisa", async () => {
    holiday("Corpus Christi", "2026-06-04");
    closure = { id: "s" };
    expect(await service.sendWhenDue()).toBe(0);
    closure = null;
    at("2026-06-20T22:00:00Z");
    holiday("Año Nuevo Andino", "2026-06-21");
    expect(await service.sendWhenDue()).toBe(0);
  });

  it("dice hasta cuándo dura un descanso o una suspensión", async () => {
    const season = (
      type: string,
      end: string | null,
      shift: string | null,
    ) => ({
      type,
      name: "Invierno",
      startDate: d("2026-06-04"),
      endDate: end && d(end),
      shift,
    });
    prisma.calendarSeason.findMany.mockResolvedValueOnce([
      season("PEDAGOGICAL_BREAK", "2026-06-19", null),
    ]);
    expect((await service.get()).preview).toEqual({
      title: "Mañana empieza el descanso pedagógico",
      message: "Jueves 4 de junio: Invierno, hasta el viernes 19 de junio.",
    });
    prisma.calendarSeason.findMany.mockResolvedValueOnce([
      season("CLASS_SUSPENSION", null, "TARDE"),
    ]);
    expect((await service.get()).preview?.message).toBe(
      "Jueves 4 de junio: Invierno, turno tarde, hasta nuevo aviso.",
    );
  });

  it("apagado, fuera de hora o si falla el cálculo no lo da por enviado", async () => {
    jest.spyOn(service["logger"], "error").mockImplementation();
    prisma.schoolEvent.findMany.mockResolvedValue([event("Hora cívica")]);
    row.enabled = false;
    expect(await service.sendWhenDue()).toBe(0);
    row.enabled = true;
    at("2026-06-03T21:55:00Z");
    expect(await service.sendWhenDue()).toBe(0);
    at("2026-06-03T22:00:00Z");
    prisma.user.findMany.mockRejectedValueOnce(new Error("caída"));
    expect(await service.sendWhenDue()).toBe(0);
    expect(row.lastSentOn).toBeNull();
    expect(await service.sendWhenDue()).toBe(3);
  });
});

it("un evento debe caer en un día real de su gestión", async () => {
  const create = jest.fn();
  const service = new SchoolEventsService({
    academicYear: { findUnique: jest.fn().mockResolvedValue({ year: 2027 }) },
    schoolEvent: { create },
  } as any);
  const dto = {
    academicYearId: "y",
    name: "Kermés",
    audience: "ALL" as const,
  };
  await expect(service.create({ ...dto, date: "2027-04-31" })).rejects.toThrow(
    "no es válida",
  );
  await expect(service.create({ ...dto, date: "2026-04-30" })).rejects.toThrow(
    "gestión 2027",
  );
  await service.create({ ...dto, date: "2027-04-30" });
  expect(create.mock.calls[0][0].data).toMatchObject({
    date: d("2027-04-30"),
    time: null,
  });
});
