import { EarlyAlertsService } from "../../early-alerts/early-alerts.service";
import { CourseAdvisorService } from "../course-advisor.service";

const COURSE = {
  id: "c1",
  level: "SECUNDARIA",
  grade: "TERCERO",
  section: "A",
  shift: "MANANA",
};
const grade = (subject: string, order: number, finalScore: number) => ({
  enrollmentId: "e1",
  scoreSer: 1,
  scoreSaber: 1,
  scoreHacer: 1,
  scoreAuto: 1,
  totalScore: finalScore,
  finalScore,
  status: "PUBLISHED",
  trimester: { order },
  teacherAssignment: {
    subject: { name: subject },
    teacher: { fullName: "Docente" },
  },
});
const record = (date: string, status: string) => ({
  enrollmentId: "e1",
  date: new Date(date),
  status,
  classPeriod: { order: 1 },
  enrollment: { classroomId: "c1" },
});

describe("CourseAdvisorService", () => {
  let prisma: any;
  let service: CourseAdvisorService;

  beforeEach(() => {
    prisma = {
      alertSettings: { findUnique: jest.fn().mockResolvedValue(null) },
      classroom: {
        findFirst: jest.fn().mockResolvedValue({
          ...COURSE,
          academicYear: { startDate: new Date("2026-02-02") },
        }),
      },
      enrollment: {
        count: jest.fn().mockResolvedValue(1),
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([
          {
            id: "e1",
            studentId: "s1",
            classroom: COURSE,
            alertFollowUps: [],
            student: {
              names: "Ana",
              lastNamePaterno: "Ejemplo",
              lastNameMaterno: null,
              _count: { disciplinaryRecords: 1 },
            },
          },
        ]),
      },
      grade: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            grade("Física", 1, 70),
            grade("Física", 2, 40),
            grade("Química", 2, 45),
          ]),
      },
      attendanceRecord: {
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest
          .fn()
          .mockResolvedValue([
            record("2026-03-02", "ABSENT"),
            record("2026-03-03", "ABSENT"),
            record("2026-03-04", "LATE"),
          ]),
      },
      // El 3 de marzo nadie tomó asistencia en el curso.
      $queryRaw: jest.fn().mockResolvedValue(
        ["2026-03-02", "2026-03-04"].map((d) => ({
          classroomId: "c1",
          date: new Date(d),
        })),
      ),
      disciplinaryRecord: { findMany: jest.fn().mockResolvedValue([]) },
      alertFollowUp: { create: jest.fn().mockResolvedValue({ id: "n1" }) },
    };
    service = new CourseAdvisorService(prisma, new EarlyAlertsService(prisma));
  });

  it("resume el curso con el último trimestre, sin contar días en que nadie tomó asistencia", async () => {
    const r = await service.students("u1", "c1");
    expect(prisma.classroom.findFirst.mock.calls[0][0].where).toMatchObject({
      id: "c1",
      advisorId: "u1",
    });
    expect(r.trimester).toBe(2);
    expect(r.students).toEqual([
      expect.objectContaining({
        fullName: "Ejemplo Ana",
        average: 43,
        failing: 2,
        absences: 1,
        lates: 1,
        faults: 1,
        alert: {
          level: "WATCH",
          attended: false,
          reasons: ["2 materias con nota menor a 51"],
        },
      }),
    ]);
  });

  it("no muestra cursos ni estudiantes ajenos", async () => {
    prisma.classroom.findFirst.mockResolvedValue(null);
    prisma.enrollment.count.mockResolvedValue(0);
    await expect(service.students("u2", "c1")).rejects.toThrow(
      "No eres asesor",
    );
    await expect(service.student("u2", "e1")).rejects.toThrow(
      "no es de un curso que asesoras",
    );
    await expect(service.addNote("u2", "e1", "Nota de prueba")).rejects.toThrow(
      "no es de un curso que asesoras",
    );
    expect(prisma.alertFollowUp.create).not.toHaveBeenCalled();
    expect(
      prisma.enrollment.findFirst.mock.calls[0][0].where.classroom,
    ).toEqual({ advisorId: "u2" });
  });

  it("la nota del asesor no da la alerta por atendida", async () => {
    await service.addNote("u1", "e1", "Conversé con el estudiante");
    expect(prisma.alertFollowUp.create.mock.calls[0][0].data).toEqual({
      enrollmentId: "e1",
      note: "Conversé con el estudiante",
      covered: {},
      createdById: "u1",
    });
  });
});
