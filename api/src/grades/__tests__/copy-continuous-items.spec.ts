import { ContinuousAssessmentListener } from "../continuous-assessment.listener";
import { ContinuousAssessmentService } from "../continuous-assessment.service";

describe("Copiar actividades a otros cursos", () => {
  const teacher = { userId: "t1", permissions: [] } as any;
  const course = (id: string, grade: string, items: any[] = []) => ({
    id,
    teacherId: "t1",
    classroomId: `c-${id}`,
    subject: { name: "Física" },
    classroom: { level: "SECUNDARIA", grade, section: "B", shift: "MANANA" },
    continuousAssessmentItems: items,
  });
  const item = (id: string, over = {}) => ({
    id,
    title: `Tarea ${id}`,
    description: "Detalle",
    dimension: "HACER",
    maxScore: 50,
    kind: "ACTIVITY",
    activityDate: new Date("2027-03-01"),
    ...over,
  });
  let prisma: any;
  let events: { emit: jest.Mock };
  let service: ContinuousAssessmentService;
  const copy = (targets: any[]) =>
    service.copyItems(
      { teacherAssignmentId: "a", trimesterId: "tr", targets },
      teacher,
    );
  const one = { itemId: "1", activityDate: "2027-03-02" };

  beforeEach(() => {
    let n = 0;
    prisma = {
      teacherAssignment: {
        findUnique: jest.fn().mockResolvedValue({
          id: "a",
          teacherId: "t1",
          subjectId: "s1",
          classroom: { academicYearId: "y1", grade: "TERCERO" },
        }),
        findMany: jest
          .fn()
          .mockResolvedValue([course("c", "PRIMERO"), course("b", "TERCERO")]),
      },
      teacherSubstitution: { findFirst: jest.fn().mockResolvedValue(null) },
      trimester: {
        findUnique: jest.fn().mockResolvedValue({
          isOpen: true,
          academicYear: { gradingMode: "PEDAGOGICAL_NOTEBOOK" },
        }),
      },
      continuousAssessmentItem: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            item("1"),
            item("2"),
            item("3", { kind: "ASSESSMENT" }),
          ]),
        create: jest.fn(({ data }) => ({ id: `n${++n}`, ...data })),
      },
      $transaction: jest.fn((steps: unknown[]) => Promise.all(steps)),
    };
    events = { emit: jest.fn() };
    service = new ContinuousAssessmentService(
      prisma,
      { findActiveExtension: jest.fn().mockResolvedValue(null) } as any,
      events as any,
    );
  });

  it("copia con las fechas nuevas y avisa una vez por curso", async () => {
    const items = ["1", "2", "3"].map((itemId) => ({
      itemId,
      activityDate: "2027-03-02",
      dueDate: "2027-03-05",
    }));
    const res = await copy([
      { teacherAssignmentId: "b", items },
      { teacherAssignmentId: "c", items: [one] },
    ]);
    expect(res).toEqual({ copied: 4, skipped: 0 });
    const rows = prisma.continuousAssessmentItem.create.mock.calls.map(
      ([{ data }]: any) => data,
    );
    expect(rows[0]).toEqual({
      teacherAssignmentId: "b",
      trimesterId: "tr",
      dimension: "HACER",
      title: "Tarea 1",
      description: "Detalle",
      maxScore: 50,
      kind: "ACTIVITY",
      activityDate: new Date("2027-03-02"),
      dueDate: new Date("2027-03-05"),
    });
    expect(rows[2].dueDate).toBeNull(); // valoración: sin entrega
    expect(
      events.emit.mock.calls.map(([, e]) => [e.classroomId, e.others]),
    ).toEqual([
      ["c-b", 1],
      ["c-c", 0],
    ]);
  });

  it("omite las que ya existen con igual título, dimensión y fecha", async () => {
    prisma.teacherAssignment.findMany.mockResolvedValue([
      course("b", "TERCERO", [
        {
          ...item("x"),
          title: " tarea 1 ",
          activityDate: new Date("2027-03-02"),
        },
      ]),
    ]);
    const res = await copy([{ teacherAssignmentId: "b", items: [one] }]);
    expect(res).toEqual({ copied: 0, skipped: 1 });
    expect(events.emit).not.toHaveBeenCalled();
  });

  it("no guarda nada si un curso, actividad o fecha no vale", async () => {
    const bad = [
      { teacherAssignmentId: "ajeno", items: [one] },
      { teacherAssignmentId: "c", items: [{ ...one, itemId: "otra" }] },
      { teacherAssignmentId: "c", items: [{ ...one, dueDate: "2027-03-01" }] },
      { teacherAssignmentId: "b", items: [one] }, // repetido
    ];
    for (const target of bad)
      await expect(
        copy([{ teacherAssignmentId: "b", items: [one] }, target]),
      ).rejects.toThrow();
    expect(prisma.continuousAssessmentItem.create).not.toHaveBeenCalled();
  });

  it("primero los paralelos del mismo grado, y dice por qué uno no se puede", async () => {
    expect(
      (await service.copyTargets("a", "tr", teacher)).map((t) => [
        t.id,
        t.blocked,
      ]),
    ).toEqual([
      ["b", null],
      ["c", null],
    ]);
    prisma.trimester.findUnique.mockResolvedValue({
      isOpen: false,
      academicYear: { gradingMode: "PEDAGOGICAL_NOTEBOOK" },
    });
    const [target] = await service.copyTargets("a", "tr", teacher);
    expect(target.blocked).toContain("cerrado");
    await expect(
      copy([{ teacherAssignmentId: "b", items: [one] }]),
    ).rejects.toThrow("cerrado");
  });

  it("el aviso junta las copiadas", async () => {
    const createNotification = jest.fn();
    const listener = new ContinuousAssessmentListener(
      { user: { findMany: () => Promise.resolve([{ id: "u1" }]) } } as any,
      { createNotification } as any,
    );
    const event = {
      itemId: "n1",
      classroomId: "c",
      subjectName: "Física",
      title: "Tarea 1",
      dueDate: null,
    };
    await listener.onActivityCreated({ ...event, others: 2 });
    await listener.onActivityCreated(event);
    expect(
      createNotification.mock.calls.map(([, n]) => [n.title, n.message]),
    ).toEqual([
      [
        "3 actividades nuevas de Física",
        "Tarea 1 y 2 más. Revisa las fechas de entrega en «Mis actividades».",
      ],
      ["Nueva actividad de Física", "Tarea 1."],
    ]);
  });
});
