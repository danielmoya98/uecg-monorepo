import { GradeComparisonService } from "./grade-comparison.service";
import { scoreStats } from "./score-stats";

describe("scoreStats", () => {
  it("resume las notas y reparte por valoración, con los límites exactos", () => {
    expect(scoreStats([50, 51, 68, 69, 84, 85])).toEqual({
      count: 6,
      average: 67.8,
      min: 50,
      max: 85,
      middle: [55, 80],
      failing: 1,
      bands: [1, 2, 2, 1],
    });
    expect(scoreStats([70])?.middle).toEqual([70, 70]);
    expect(scoreStats([])).toBeNull();
  });
});

describe("GradeComparisonService", () => {
  const grade = (
    enrollmentId: string,
    order: number,
    totalScore: number | null,
    finalScore: number | null = totalScore,
    teacherAssignmentId = "mat",
  ) => ({
    enrollmentId,
    teacherAssignmentId,
    totalScore,
    finalScore,
    trimester: { order },
  });
  let grades: ReturnType<typeof grade>[];
  let prisma: any;
  let service: GradeComparisonService;

  beforeEach(() => {
    prisma = {
      academicYear: {
        findFirst: jest.fn(async () => ({
          id: "y",
          year: 2026,
          trimesters: [1, 2, 3].map((order) => ({ name: `T${order}`, order })),
        })),
      },
      classroom: {
        findMany: jest.fn(async () => [
          {
            id: "c",
            level: "SECUNDARIA",
            grade: "PRIMERO",
            section: "A",
            shift: "MANANA",
            _count: { enrollments: 3 },
            subjectAssignments: [
              {
                id: "mat",
                subject: { id: "s1", name: "Matemática" },
                teacher: { fullName: "Docente Uno" },
              },
              {
                id: "art",
                subject: { id: "s2", name: "Artes" },
                teacher: { fullName: "Docente Dos" },
              },
            ],
          },
        ]),
      },
      grade: { findMany: jest.fn(async () => grades) },
    };
    service = new GradeComparisonService(prisma);
  });

  it("usa la nota definitiva y promedia el año solo con los tres trimestres", async () => {
    grades = [
      // Con reforzamiento vale la definitiva.
      grade("a", 1, 40, 51),
      grade("a", 2, 50),
      grade("a", 3, 50),
      // Sin el tercer trimestre no tiene promedio anual.
      grade("b", 1, 80),
      grade("b", 2, 90),
      grade("c", 1, null),
    ];
    const [course] = (await service.compare("y")).courses;
    const math = course.subjects.find((s) => s.subject === "Matemática")!;
    expect(math.stats["1"]).toMatchObject({
      count: 2,
      average: 65.5,
      failing: 0,
    });
    // (51 + 50 + 50) / 3 = 50,33 → 50, como el cierre.
    expect(math.stats["year"]).toMatchObject({
      count: 1,
      average: 50,
      failing: 1,
    });
    expect(course.subjects.map((s) => s.subject)).toEqual([
      "Artes",
      "Matemática",
    ]);
    expect(course.subjects[0].stats["1"]).toBeNull();
  });

  it("cuenta una vez al estudiante que reprueba varias materias", async () => {
    grades = [
      grade("a", 1, 30),
      grade("a", 1, 40, 40, "art"),
      grade("b", 1, 90),
      grade("b", 1, 60, 60, "art"),
    ];
    const { totals } = (await service.compare()).courses[0];
    expect(totals["1"]).toEqual({ average: 55, graded: 2, failing: 1 });
    expect(totals["2"]).toBeNull();
  });

  it("deja fuera borradores, retirados e Inicial", async () => {
    grades = [];
    await service.compare("y");
    const { where } = prisma.grade.findMany.mock.calls[0][0];
    expect(where.status).toEqual({ not: "DRAFT" });
    expect(where.enrollment.status.in).not.toContain("RETIRADO");
    expect(prisma.classroom.findMany.mock.calls[0][0].where.level).toEqual({
      not: "INICIAL",
    });
  });

  it("avisa si la gestión no existe", async () => {
    prisma.academicYear.findFirst.mockResolvedValue(null);
    await expect(service.compare("x")).rejects.toThrow(
      "No se encontró la gestión",
    );
  });
});
