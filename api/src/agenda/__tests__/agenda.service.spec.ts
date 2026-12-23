import { AgendaService } from "../agenda.service";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const teacher = { userId: "t1", permissions: [] } as any;

describe("Agenda de exámenes y tareas", () => {
  let prisma: any;
  let closure: any;
  let createInBatches: jest.Mock;
  let service: AgendaService;
  const exam = {
    kind: "EXAM" as const,
    title: "Fracciones",
    date: "2027-03-15",
  };

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2027-03-01T15:00:00Z") });
    closure = null;
    const rows = () => ({ findMany: jest.fn().mockResolvedValue([]) });
    prisma = {
      teacherAssignment: {
        findUnique: jest.fn().mockResolvedValue({
          id: "a",
          teacherId: "t1",
          classroomId: "c1",
          subject: { name: "Matemática" },
          classroom: {
            academicYear: {
              id: "y",
              status: "ACTIVE",
              endDate: d("2027-12-10"),
              gradingMode: "DIRECT_SHEET",
            },
          },
        }),
      },
      teacherSubstitution: { findFirst: jest.fn().mockResolvedValue(null) },
      agendaItem: {
        ...rows(),
        create: jest.fn().mockResolvedValue({ id: "i1" }),
        findUnique: jest.fn().mockResolvedValue({
          teacherAssignment: { id: "a", teacherId: "t1" },
        }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      continuousAssessmentItem: rows(),
      schoolEvent: rows(),
      holiday: rows(),
      user: { findMany: jest.fn().mockResolvedValue([{ id: "u1" }]) },
      studentGuardian: {
        findFirst: jest.fn().mockResolvedValue({ studentId: "s" }),
      },
      enrollment: {
        findFirst: jest.fn().mockResolvedValue({
          id: "e1",
          classroomId: "c1",
          academicYear: {
            id: "y",
            startDate: d("2027-02-01"),
            endDate: d("2027-12-10"),
          },
        }),
      },
    };
    createInBatches = jest.fn().mockResolvedValue(1);
    service = new AgendaService(
      prisma,
      { forDay: () => Promise.resolve({ closure: () => closure }) } as any,
      { createInBatches } as any,
    );
  });
  afterEach(() => jest.useRealTimers());

  it("anota y avisa al curso; a los tutores, solo si es para mañana", async () => {
    await service.create("a", exam, teacher);
    await jest.advanceTimersByTimeAsync(0);
    expect(prisma.agendaItem.create.mock.calls[0][0].data).toMatchObject({
      kind: "EXAM",
      title: "Fracciones",
      notes: null,
      date: d("2027-03-15"),
      createdById: "t1",
    });
    expect(createInBatches.mock.calls[0][0][0].dto).toMatchObject({
      title: "Examen de Matemática",
      message: "Fracciones: lunes 15 de marzo.",
    });
    expect(prisma.user.findMany.mock.calls[0][0].where.OR).toHaveLength(1);
    await service.create("a", { ...exam, date: "2027-03-02" }, teacher);
    await jest.advanceTimersByTimeAsync(0);
    expect(prisma.user.findMany.mock.calls[1][0].where.OR).toHaveLength(2);
  });

  it.each([
    ["2027-02-28", "ya pasó"],
    ["2027-04-31", "no es válida"],
    ["2027-12-13", "posterior"],
  ])("rechaza %s: %s", async (date, message) => {
    await expect(
      service.create("a", { ...exam, date }, teacher),
    ).rejects.toThrow(message);
    expect(prisma.agendaItem.create).not.toHaveBeenCalled();
  });

  it("no anota en un día sin clases ni en la materia de otro", async () => {
    closure = { name: "Descanso pedagógico" };
    await expect(service.create("a", exam, teacher)).rejects.toThrow(
      "Descanso pedagógico",
    );
    closure = null;
    prisma.holiday.findMany.mockResolvedValue([
      { id: "h", name: "Feriado", date: d("2027-03-15") },
    ]);
    await expect(service.create("a", exam, teacher)).rejects.toThrow("Feriado");
    const other = { userId: "t2", permissions: [] } as any;
    await expect(service.create("a", exam, other)).rejects.toThrow();
    await expect(service.remove("i1", other)).rejects.toThrow();
    expect(prisma.agendaItem.deleteMany).not.toHaveBeenCalled();
  });

  it("una tarea en línea lleva hora límite de Bolivia; un examen no", async () => {
    const task = { ...exam, kind: "TASK" as const, submitTime: "18:30" };
    await service.create("a", { ...task, acceptsLate: true }, teacher);
    await jest.advanceTimersByTimeAsync(0);
    expect(prisma.agendaItem.create.mock.calls[0][0].data).toMatchObject({
      submitBy: new Date("2027-03-15T22:30:00Z"),
      acceptsLate: true,
    });
    expect(createInBatches.mock.calls[0][0][0].dto.message).toContain(
      "por la app hasta el lunes 15 de marzo, 18:30",
    );
    await expect(
      service.create("a", { ...exam, submitTime: "18:30" }, teacher),
    ).rejects.toThrow("Solo las tareas");
    await expect(
      service.create(
        "a",
        { ...task, date: "2027-03-01", submitTime: "10:59" },
        teacher,
      ),
    ).rejects.toThrow("ya pasó");
  });

  it("no se quita una tarea que ya tiene entregas", async () => {
    prisma.agendaItem.deleteMany.mockResolvedValue({ count: 0 });
    await expect(service.remove("i1", teacher)).rejects.toThrow(
      "entregaron esta tarea",
    );
  });

  it("con suplente, el titular ve pero no anota", async () => {
    prisma.teacherSubstitution.findFirst.mockResolvedValue({
      substituteTeacherId: "t2",
      endDate: d("2027-03-05"),
      substituteTeacher: { fullName: "Suplente" },
    });
    expect((await service.forAssignment("a", teacher)).canWrite).toBe(false);
    expect(
      (await service.forAssignment("a", { ...teacher, userId: "t2" })).canWrite,
    ).toBe(true);
  });

  it("junta todo por fecha para la familia vinculada", async () => {
    const course = { subject: { name: "Matemática" } };
    prisma.agendaItem.findMany.mockResolvedValue([
      {
        id: "1",
        kind: "EXAM",
        title: "Fracciones",
        notes: "Regla",
        date: d("2027-03-15"),
        teacherAssignment: course,
        submissions: [],
      },
    ]);
    prisma.continuousAssessmentItem.findMany.mockResolvedValue([
      {
        id: "2",
        title: "Maqueta",
        description: null,
        dueDate: d("2027-03-10"),
        teacherAssignment: course,
      },
    ]);
    prisma.schoolEvent.findMany.mockResolvedValue([
      { id: "3", name: "Kermés", date: d("2027-03-15"), time: "10:00" },
    ]);
    prisma.holiday.findMany.mockResolvedValue([
      { id: "4", name: "Viernes Santo", date: d("2027-03-26") },
      { id: "5", name: "Domingo", date: d("2027-03-28") },
    ]);
    const items = await service.forStudent("s", teacher);
    expect(items.map((i) => [i.date, i.kind, i.title])).toEqual([
      ["2027-03-10", "ACTIVITY", "Maqueta"],
      ["2027-03-15", "EXAM", "Fracciones"],
      ["2027-03-15", "EVENT", "Kermés"],
      ["2027-03-26", "HOLIDAY", "Viernes Santo"],
    ]);
    prisma.studentGuardian.findFirst.mockResolvedValue(null);
    await expect(service.forStudent("s", teacher)).rejects.toThrow(
      "vinculación",
    );
    prisma.studentGuardian.findFirst.mockResolvedValue({ studentId: "s" });
    prisma.enrollment.findFirst.mockResolvedValue(null);
    expect(await service.forStudent("s", teacher)).toEqual([]);
  });
});
