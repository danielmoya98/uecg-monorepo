import { validate } from "class-validator";
import { SeenMomentDto } from "../key-moments.controller";
import { KeyMomentsService } from "../key-moments.service";

const user = (role: string) =>
  ({ userId: "u1", email: "", role, permissions: [] }) as never;

describe("KeyMomentsService", () => {
  let prisma: any;
  let days: { day: string; status: string }[];
  let service: KeyMomentsService;

  const summary = (name: string, score: number) => ({
    finalAnnualScore: score,
    t1FinalScore: score - 5,
    t2FinalScore: score,
    t3FinalScore: score + 5,
    subject: { name },
  });
  const promoted = (over: object = {}) => ({
    id: "e1",
    promotionStatus: "PROMOVIDO",
    academicYearId: "y1",
    academicYear: { year: 2026, startDate: new Date("2026-02-02") },
    classroom: { level: "PRIMARIA", grade: "SEXTO" },
    student: { id: "s1", names: "ANA MARÍA", gender: "FEMENINO" },
    annualSubjectSummaries: [summary("Física", 80), summary("Lenguaje", 70)],
    ...over,
  });
  const grade = (subject: string, order: number, finalScore: number) => ({
    finalScore,
    trimester: { order },
    teacherAssignment: { subject: { name: subject } },
  });

  beforeEach(() => {
    days = Array.from({ length: 20 }, (_, i) => ({
      day: `d${i}`,
      status: "PRESENT",
    }));
    prisma = {
      keyMomentSeen: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn(),
      },
      enrollment: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      trimester: { findFirst: jest.fn().mockResolvedValue(null) },
      academicYear: { findFirst: jest.fn().mockResolvedValue(null) },
      classroom: { count: jest.fn().mockResolvedValue(12) },
      gradeSubmissionExtension: { count: jest.fn().mockResolvedValue(0) },
      teacherAssignment: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new KeyMomentsService(prisma, {
      attendanceDays: jest.fn(async () => new Map([["e1", days]])),
    } as never);
  });

  const closeTrimester = (order: number) =>
    prisma.trimester.findFirst.mockResolvedValue({
      id: "t2",
      order,
      academicYearId: "y1",
      academicYear: { year: 2026 },
    });

  it("celebra al promovido con su nombre, su próximo curso y datos positivos", async () => {
    prisma.enrollment.findMany.mockResolvedValueOnce([promoted()]);
    const [moment] = await service.pending(user("ESTUDIANTE"));
    expect(moment.title).toBe("¡Promovida!");
    expect(moment.report).toEqual({ academicYearId: "y1" });
    expect(moment.message).toBe(
      "Muy bien, Ana. Lo lograste. Pasas a 1.º de Secundaria.",
    );
    expect(moment.stats).toEqual([
      { label: "Promedio anual", value: "75" },
      { label: "Mejor materia", value: "Física" },
      { label: "Asistencia", value: "100 %" },
      { label: "Seguidos sin faltar", value: "20 días" },
    ]);
  });

  it("una mala asistencia no aparece: la reemplaza el mejor trimestre", async () => {
    days = days.map((d, i) => ({ ...d, status: i % 3 ? "PRESENT" : "ABSENT" }));
    prisma.enrollment.findMany.mockResolvedValueOnce([promoted()]);
    const [moment] = await service.pending(user("ESTUDIANTE"));
    expect(moment.stats.map((s) => s.label)).toEqual([
      "Promedio anual",
      "Mejor materia",
      "Mejor trimestre",
    ]);
    expect(moment.stats[2].value).toBe("3.er (80)");
  });

  it("solo busca promovidos y egresados: el retenido no recibe celebración", async () => {
    await service.pending(user("ESTUDIANTE"));
    const { where } = prisma.enrollment.findMany.mock.calls[0][0];
    expect(where.promotionStatus.in).toEqual(["PROMOVIDO", "EGRESADO"]);
    expect(where.student).toEqual({ user: { id: "u1" } });
  });

  it("no repite lo ya visto y al tutor le habla de su hija", async () => {
    prisma.enrollment.findMany.mockResolvedValueOnce([
      promoted(),
      promoted({ id: "e2", promotionStatus: "EGRESADO" }),
    ]);
    prisma.keyMomentSeen.findMany.mockResolvedValue([
      { key: "promotion:e1:PROMOVIDO" },
    ]);
    const moments = await service.pending(user("PADRE"));
    expect(moments.map((m) => m.title)).toEqual(["¡Ana es bachiller!"]);
    expect(moments[0].report?.studentId).toBe("s1");
  });

  it("celebra que el promedio subió, comparando materias con ambas notas", async () => {
    closeTrimester(2);
    prisma.enrollment.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([
      {
        id: "e1",
        student: { names: "Luis" },
        grades: [
          grade("Física", 1, 50),
          grade("Física", 2, 64),
          grade("Lenguaje", 1, 70),
          grade("Lenguaje", 2, 72),
          grade("Música", 2, 100), // sin nota anterior: no se compara
        ],
      },
    ]);
    const [moment] = await service.pending(user("ESTUDIANTE"));
    expect(moment.message).toBe(
      "Muy bien, Luis. Son 8 puntos más que el trimestre anterior.",
    );
    expect(moment.stats[2].value).toBe("Física (+14)");
  });

  it("no celebra una subida mínima ni un promedio reprobado", async () => {
    closeTrimester(2);
    const student = (id: string, before: number, after: number) => ({
      id,
      student: { names: "Luis" },
      grades: [grade("Física", 1, before), grade("Física", 2, after)],
    });
    prisma.enrollment.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([student("a", 70, 72), student("b", 30, 50)]);
    expect(await service.pending(user("PADRE"))).toEqual([]);
  });

  describe("docente", () => {
    const assignment = (graded: string[]) => ({
      classroomId: "c1",
      classroom: { enrollments: [{ id: "e1" }, { id: "e2" }] },
      grades: graded.map((enrollmentId) => ({ enrollmentId })),
    });

    it("celebra cuando publicó todas sus notas sin prórroga", async () => {
      closeTrimester(2);
      prisma.teacherAssignment.findMany.mockResolvedValue([
        assignment(["e1", "e2"]),
        assignment(["e1", "e2"]),
      ]);
      const [moment] = await service.pending(user("DOCENTE"));
      expect(moment.stats.map((s) => s.value)).toEqual(["1", "2", "4"]);
    });

    it("no celebra si falta una nota o si pidió prórroga", async () => {
      closeTrimester(2);
      prisma.teacherAssignment.findMany.mockResolvedValue([assignment(["e1"])]);
      expect(await service.pending(user("DOCENTE"))).toEqual([]);

      prisma.teacherAssignment.findMany.mockResolvedValue([
        assignment(["e1", "e2"]),
      ]);
      prisma.gradeSubmissionExtension.count.mockResolvedValue(1);
      expect(await service.pending(user("DOCENTE"))).toEqual([]);
    });
  });

  it("Dirección celebra el cierre solo si hubo dictámenes; otros roles, nada", async () => {
    prisma.academicYear.findFirst.mockResolvedValue({ id: "y1", year: 2026 });
    expect(await service.pending(user("DIRECTOR"))).toEqual([]);
    prisma.enrollment.groupBy.mockResolvedValue([
      { promotionStatus: "PROMOVIDO", _count: 300 },
    ]);
    const [moment] = await service.pending(user("DIRECTOR"));
    expect(moment.stats.map((s) => s.label)).toEqual(["Promovidos", "Cursos"]);
    expect(await service.pending(user("PORTERO"))).toEqual([]);
  });

  it("solo acepta claves de momentos", async () => {
    const id = "123e4567-e89b-42d3-a456-426614174000";
    const check = async (key: string) =>
      (await validate(Object.assign(new SeenMomentDto(), { key }))).length ===
      0;
    expect(await check(`promotion:${id}:EGRESADO`)).toBe(true);
    expect(await check(`progress:${id}:2`)).toBe(true);
    expect(await check("cualquier cosa")).toBe(false);
  });
});
