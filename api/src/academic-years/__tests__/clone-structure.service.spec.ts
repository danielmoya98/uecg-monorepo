import { CloneStructureService } from "../clone-structure.service";

const teacher = (id: string, status = "ACTIVE") => ({
  id,
  fullName: `Docente ${id}`,
  status,
  role: { name: "DOCENTE" },
});
const assignment = (
  id: string,
  subjectId: string,
  t: ReturnType<typeof teacher>,
  subjectActive = true,
) => ({
  id,
  subjectId,
  teacherId: t.id,
  teacher: t,
  subject: { name: subjectId, isActive: subjectActive },
});
const slot = (
  teacherAssignmentId: string,
  dayOfWeek: number,
  period = "p1",
) => ({
  teacherAssignmentId,
  dayOfWeek,
  classPeriodId: period,
  physicalSpaceId: null,
  physicalSpace: null,
  classPeriod: { name: period, order: 1, isActive: true, isBreak: false },
});
const course = (section: string, over: object = {}) => ({
  id: `src-${section}`,
  level: "SECUNDARIA",
  grade: "PRIMERO",
  section,
  shift: "MANANA",
  capacity: 30,
  baseRoomId: "r1",
  baseRoom: { isActive: true },
  advisorId: "t1",
  advisor: teacher("t1"),
  subjectAssignments: [] as object[],
  scheduleSlots: [] as object[],
  ...over,
});

describe("CloneStructureService", () => {
  let from: ReturnType<typeof course>[];
  let into: any[];
  let targetStatus: string;
  let prisma: any;
  let service: CloneStructureService;
  const written = (model: string) =>
    prisma[model].createMany.mock.calls[0][0].data;

  beforeEach(() => {
    const gone = teacher("ido", "INACTIVE");
    targetStatus = "PLANNING";
    from = [
      course("A", {
        subjectAssignments: [
          assignment("a1", "fisica", teacher("t1")),
          assignment("a2", "quimica", gone),
          assignment("a3", "retirada", teacher("t1"), false),
        ],
        scheduleSlots: [slot("a1", 1), slot("a2", 2), slot("a3", 3)],
      }),
      course("B", {
        subjectAssignments: [assignment("b1", "quimica", gone)],
        scheduleSlots: [slot("b1", 1), slot("b1", 4)],
      }),
    ];
    into = [];
    prisma = {
      academicYear: {
        findUnique: jest.fn(({ where: { id } }) =>
          Promise.resolve(
            id === "nueva"
              ? { id, year: 2027, status: targetStatus }
              : { id, year: 2026, status: "ACTIVE" },
          ),
        ),
      },
      classroom: {
        findMany: jest.fn(({ where }) =>
          Promise.resolve(where.academicYearId === "nueva" ? into : from),
        ),
        createMany: jest.fn(),
      },
      teacherAssignment: { createMany: jest.fn() },
      scheduleSlot: { createMany: jest.fn() },
      user: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(1),
      },
      $executeRaw: jest.fn(),
      $transaction: jest.fn((run) => run(prisma)),
    };
    service = new CloneStructureService(prisma);
  });

  it("la vista previa cuenta y señala a los docentes que ya no trabajan", async () => {
    const p = await service.preview("nueva", "vieja");
    expect(p.classrooms).toEqual({ total: 2, existing: 0 });
    expect(p.assignments).toEqual({
      total: 4,
      existing: 0,
      inactiveSubjects: 1,
    });
    expect(p.missingTeachers).toEqual([
      { id: "ido", fullName: "Docente ido", assignments: 2 },
    ]);
  });

  it("copia cursos, materias y horario, y deja fuera lo que no tiene docente", async () => {
    const r = await service.apply("nueva", { sourceYearId: "vieja" });
    expect(r).toMatchObject({
      classrooms: 2,
      assignments: 1,
      slots: 1,
      withoutTeacher: 2,
      clashes: [],
    });
    const [a] = written("classroom");
    expect(a).toMatchObject({ baseRoomId: "r1", advisorId: null });
    expect(written("scheduleSlot")[0]).toMatchObject({
      classroomId: a.id,
      teacherId: "t1",
      academicYearId: "nueva",
    });
  });

  it("con reemplazo lo asigna, y salta el periodo en que ya da clase en otro curso", async () => {
    // t1 ya tiene Física en A el lunes: no puede dar Química en B a la misma hora.
    const r = await service.apply("nueva", {
      sourceYearId: "vieja",
      cloneAdvisors: true,
      replacements: [{ teacherId: "ido", replacementId: "t1" }],
    });
    expect(r).toMatchObject({
      assignments: 3,
      slots: 3,
      withoutTeacher: 0,
      clashes: [
        { section: "B", subject: "quimica", dayOfWeek: 1, period: "p1" },
      ],
    });
    expect(written("classroom")[0].advisorId).toBe("t1");
  });

  it("respeta lo que la gestión nueva ya tiene y se puede repetir", async () => {
    into = [
      {
        ...course("A"),
        id: "ya",
        subjectAssignments: [
          { id: "n1", classroomId: "ya", subjectId: "fisica", teacherId: "t9" },
        ],
        scheduleSlots: [
          { ...slot("n1", 1), classroomId: "ya", teacherId: "t9" },
        ],
      },
    ];
    const r = await service.apply("nueva", { sourceYearId: "vieja" });
    expect(r).toMatchObject({
      classrooms: 1,
      assignments: 0,
      slots: 0,
      clashes: [],
    });
    expect(written("classroom")[0].section).toBe("B");
  });

  it("solo cursos: no toca materias ni horario", async () => {
    const r = await service.apply("nueva", {
      sourceYearId: "vieja",
      cloneAssignments: false,
      cloneBaseRooms: false,
    });
    expect(r).toMatchObject({ classrooms: 2, assignments: 0, slots: 0 });
    expect(written("classroom")[0].baseRoomId).toBeNull();
  });

  it("rechaza la misma gestión, una cerrada y un reemplazo no válido", async () => {
    await expect(
      service.apply("vieja", { sourceYearId: "vieja" }),
    ).rejects.toThrow("distinta");
    prisma.user.count.mockResolvedValue(0);
    await expect(
      service.apply("nueva", {
        sourceYearId: "vieja",
        replacements: [{ teacherId: "ido", replacementId: "x" }],
      }),
    ).rejects.toThrow("docente activo");
    targetStatus = "CLOSED";
    await expect(
      service.apply("nueva", { sourceYearId: "vieja" }),
    ).rejects.toThrow("cerrada");
  });
});
