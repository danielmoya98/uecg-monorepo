import { DEFAULT_RULES, evaluateSubject } from "../alert-rules";
import { TeacherRiskService } from "../teacher-risk.service";

const texts = (scores: [number, number][], absent: string[] = []) =>
  evaluateSubject(new Map(scores), absent, DEFAULT_RULES).map((r) => r.text);

describe("evaluateSubject", () => {
  it("avisa por la última nota, no por una anterior ya superada", () => {
    expect(
      texts([
        [1, 60],
        [2, 45],
      ]),
    ).toEqual(["Nota 45 en el trimestre 2", "Bajó 15 puntos: de 60 a 45"]);
    expect(
      texts([
        [1, 40],
        [2, 51],
      ]),
    ).toEqual([]);
  });

  it("una caída solo cuenta si de repetirse quedaría bajo 51", () => {
    expect(
      texts([
        [1, 95],
        [2, 84],
      ]),
    ).toEqual([]);
    expect(
      texts([
        [1, 70],
        [2, 60],
      ]),
    ).toEqual(["Bajó 10 puntos: de 70 a 60"]);
    expect(
      texts([
        [1, 69],
        [2, 60],
      ]),
    ).toEqual([]);
  });

  it("cuenta las faltas a la clase y respeta las reglas apagadas", () => {
    const days = ["2026-05-04", "2026-05-06", "2026-05-11"];
    expect(texts([], days)).toEqual(["Faltó 3 días a tu clase en 30 días"]);
    expect(texts([], days.slice(1))).toEqual([]);
    expect(
      evaluateSubject(
        new Map([
          [1, 70],
          [2, 52],
        ]),
        days,
        { gradeDrop: 0, absences: 0 },
      ),
    ).toEqual([]);
  });
});

describe("TeacherRiskService", () => {
  const grade = (
    enrollmentId: string,
    teacherAssignmentId: string,
    finalScore: number,
  ) => ({
    enrollmentId,
    teacherAssignmentId,
    finalScore,
    totalScore: finalScore,
    scoreSer: null,
    scoreSaber: null,
    scoreHacer: null,
    scoreAuto: null,
    status: "PUBLISHED",
    trimester: { order: 1 },
    teacherAssignment: { subject: { name: "Física" } },
  });
  const student = (names: string) => ({ names, lastNamePaterno: "Ejemplo" });

  it("devuelve una fila por materia del docente, lo urgente primero", async () => {
    const prisma: any = {
      teacherAssignment: {
        findMany: jest.fn().mockResolvedValue([
          { id: "a1", subject: { name: "Física" }, classroom: { id: "c1" } },
          { id: "a2", subject: { name: "Química" }, classroom: { id: "c1" } },
        ]),
      },
      enrollment: {
        findMany: jest.fn().mockResolvedValue([
          { id: "e1", classroomId: "c1", student: student("Ana") },
          { id: "e2", classroomId: "c1", student: student("Luis") },
        ]),
      },
      grade: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            grade("e1", "a1", 30),
            grade("e1", "a2", 80),
            grade("e2", "a1", 45),
            grade("trasladado", "a1", 20),
          ]),
      },
      attendanceRecord: {
        groupBy: jest.fn().mockResolvedValue(
          [4, 6, 8].map((d) => ({
            enrollmentId: "e2",
            teacherAssignmentId: "a1",
            date: new Date(`2026-05-0${d}`),
          })),
        ),
      },
    };
    const service = new TeacherRiskService(prisma, {
      getRules: () => Promise.resolve(DEFAULT_RULES),
    } as never);

    const { students } = await service.list("t1");

    expect(students.map((s) => [s.fullName, s.subject, s.level])).toEqual([
      ["Ejemplo Luis", "Física", "URGENT"],
      ["Ejemplo Ana", "Física", "WATCH"],
    ]);
    expect(students[1].scores).toEqual([30, null, null]);
    const { where } = prisma.teacherAssignment.findMany.mock.calls[0][0];
    expect(where.OR[0]).toEqual({ teacherId: "t1" });
  });

  it("sin materias no consulta nada más", async () => {
    const prisma: any = {
      teacherAssignment: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new TeacherRiskService(prisma, {
      getRules: () => Promise.resolve(DEFAULT_RULES),
    } as never);
    expect((await service.list("t1")).students).toEqual([]);
  });
});
