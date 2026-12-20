import { DaySeasons } from "../../calendar-seasons/calendar-seasons.service";
import { TeacherComplianceService } from "../teacher-compliance.service";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const room = { id: "c1", level: "PRIMARIA", grade: "PRIMERO", section: "A" };
const period = {
  id: "p1",
  shift: "MANANA",
  startTime: "08:00",
  endTime: "08:40",
};

describe("TeacherComplianceService", () => {
  let prisma: any;
  let closures: any[];
  let service: TeacherComplianceService;
  const load = async () => (await service.list()).teachers;

  beforeEach(() => {
    // Miércoles 10 de junio de 2026, 10:00 en Bolivia.
    jest.useFakeTimers({ now: new Date("2026-06-10T14:00:00Z") });
    closures = [];
    prisma = {
      academicYear: {
        findFirst: jest.fn().mockResolvedValue({
          id: "y",
          startDate: day("2026-02-02"),
          endDate: day("2026-12-04"),
          trimesters: [
            {
              id: "t1",
              name: "PRIMER_TRIMESTRE",
              startDate: day("2026-02-02"),
              endDate: day("2026-05-15"),
              isOpen: false,
            },
            {
              id: "t2",
              name: "SEGUNDO_TRIMESTRE",
              startDate: day("2026-05-18"),
              endDate: day("2026-06-05"),
              isOpen: true,
            },
          ],
        }),
      },
      teacherAssignment: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: "a1",
            teacherId: "titular",
            createdAt: day("2026-01-10"),
            teacher: { fullName: "Titular" },
            subject: { name: "Física" },
            classroom: room,
          },
        ]),
      },
      teacherSubstitution: { findMany: jest.fn().mockResolvedValue([]) },
      enrollment: {
        groupBy: jest
          .fn()
          .mockResolvedValue([{ classroomId: "c1", _count: { _all: 20 } }]),
      },
      classPeriod: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            ["p1", "p2", "p3", "p4"].map((id) => ({ id, shift: "MANANA" })),
          ),
      },
      holiday: { findMany: jest.fn().mockResolvedValue([]) },
      scheduleSlot: {
        findMany: jest.fn().mockResolvedValue(
          [1, 2, 3].map((dayOfWeek) => ({
            dayOfWeek,
            classroomId: "c1",
            teacherAssignmentId: "a1",
            classPeriod: period,
          })),
        ),
      },
      $queryRaw: jest.fn().mockResolvedValue([
        // El martes 9 y el lunes 1 otro curso del turno tomó asistencia; el lunes 8, este.
        {
          date: day("2026-06-09"),
          classroomId: "otro",
          periodId: "p1",
          shift: "MANANA",
        },
        {
          date: day("2026-06-08"),
          classroomId: "c1",
          periodId: "p1",
          shift: "MANANA",
        },
        {
          date: day("2026-06-01"),
          classroomId: "otro",
          periodId: "p1",
          shift: "MANANA",
        },
      ]),
      grade: { groupBy: jest.fn().mockResolvedValue([]) },
      gradeSubmissionExtension: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new TeacherComplianceService(prisma, {
      forDay: (iso: string) => Promise.resolve(new DaySeasons(iso, closures)),
    } as any);
  });
  afterEach(() => jest.useRealTimers());

  it("cuenta las clases sin asistencia, sin los días en que nadie del turno la tomó", async () => {
    const [t] = await load();
    // Hoy, ayer y el lunes 1 sin tomar; el 8 sí. El 2 y el 3 no hubo registros en el turno.
    expect(t.attendance.missed.map((m) => m.date)).toEqual([
      "2026-06-10",
      "2026-06-09",
      "2026-06-01",
    ]);
    expect(t.attendance).toMatchObject({
      expected: 4,
      todayExpected: 1,
      todayMissed: 1,
    });
  });

  it("no reclama una clase de hoy hasta 15 minutos después de que termine", async () => {
    jest.setSystemTime(new Date("2026-06-10T12:54:00Z"));
    expect((await load())[0].attendance.todayExpected).toBe(0);
    jest.setSystemTime(new Date("2026-06-10T12:55:00Z"));
    expect((await load())[0].attendance.todayExpected).toBe(1);
  });

  it("no cuenta feriados ni suspensiones, y explica por qué hoy no hay clases", async () => {
    prisma.holiday.findMany.mockResolvedValue([
      { name: "Feriado local", date: day("2019-06-10"), isRecurring: true },
    ]);
    const res = await service.list();
    expect(res.noClassesToday).toBe("Feriado local");
    expect(res.teachers[0].attendance.todayExpected).toBe(0);

    closures = [
      {
        id: "s",
        type: "CLASS_SUSPENSION",
        name: "Paro",
        startDate: day("2026-06-01"),
        endDate: null,
        shift: "MANANA",
        periods: [],
      },
    ];
    expect((await load())[0].attendance.expected).toBe(0);
  });

  it("durante una suplencia responde el suplente", async () => {
    prisma.teacherSubstitution.findMany.mockResolvedValue([
      {
        teacherAssignmentId: "a1",
        startDate: day("2026-06-09"),
        endDate: day("2026-06-12"),
        substituteTeacher: { id: "sup", fullName: "Suplente" },
      },
    ]);
    const teachers = await load();
    const of = (id: string) => teachers.find((t) => t.teacherId === id)!;
    expect(of("sup").attendance.missed.map((m) => m.date)).toEqual([
      "2026-06-10",
      "2026-06-09",
    ]);
    expect(of("sup").grades.pending).toHaveLength(1);
    expect(of("titular").attendance.missed.map((m) => m.date)).toEqual([
      "2026-06-01",
    ]);
  });

  it("no reclama días anteriores a que se asignara la materia", async () => {
    const [a] = await prisma.teacherAssignment.findMany();
    prisma.teacherAssignment.findMany.mockResolvedValue([
      { ...a, createdAt: new Date("2026-06-09T15:00:00Z") },
    ]);
    expect((await load())[0].attendance.missed.map((m) => m.date)).toEqual([
      "2026-06-10",
      "2026-06-09",
    ]);
  });

  it("las notas en borrador siguen pendientes y una prórroga vigente evita el atraso", async () => {
    prisma.grade.groupBy.mockResolvedValue([
      { teacherAssignmentId: "a1", status: "PUBLISHED", _count: { _all: 12 } },
      { teacherAssignmentId: "a1", status: "DRAFT", _count: { _all: 5 } },
    ]);
    expect((await load())[0].grades).toMatchObject({
      expected: 20,
      published: 12,
      pending: [{ missing: 8, drafts: 5, overdue: true, extendedUntil: null }],
    });

    const expiresAt = new Date("2026-06-12T23:59:00Z");
    prisma.gradeSubmissionExtension.findMany.mockResolvedValue([
      { teacherId: "titular", teacherAssignmentId: null, expiresAt },
    ]);
    expect((await load())[0].grades.pending[0]).toMatchObject({
      overdue: false,
      extendedUntil: expiresAt,
    });
  });

  describe("bloques de la misma materia", () => {
    // Miércoles de 07:00 a 09:40: p1, p2 y p3 seguidos (con recreo en medio).
    const times: Record<string, [string, string]> = {
      p1: ["07:00", "07:40"],
      p2: ["07:40", "08:20"],
      p3: ["08:40", "09:40"],
      p4: ["09:40", "10:20"],
    };
    const schedule = (ids: string[]) =>
      prisma.scheduleSlot.findMany.mockResolvedValue(
        ids.map((id) => ({
          dayOfWeek: 3,
          classroomId: "c1",
          teacherAssignmentId: "a1",
          classPeriod: {
            id,
            shift: "MANANA",
            startTime: times[id][0],
            endTime: times[id][1],
          },
        })),
      );
    const takenToday = (periodId: string) =>
      prisma.$queryRaw.mockResolvedValue([
        {
          date: day("2026-06-10"),
          classroomId: "c1",
          periodId,
          shift: "MANANA",
        },
      ]);

    it("varios periodos seguidos son una sola clase", async () => {
      schedule(["p3", "p1", "p2"]);
      const { attendance } = (await load())[0];
      expect(attendance).toMatchObject({
        todayExpected: 1,
        todayMissed: 1,
        missed: [{ startTime: "07:00", endTime: "09:40" }],
      });

      takenToday("p1");
      expect((await load())[0].attendance).toMatchObject({
        todayExpected: 1,
        todayMissed: 0,
      });
    });

    it("espera a que termine el último periodo", async () => {
      schedule(["p1", "p2", "p3"]);
      jest.setSystemTime(new Date("2026-06-10T13:54:00Z"));
      expect((await load())[0].attendance.todayExpected).toBe(0);
    });

    it("separados por otra materia son dos clases", async () => {
      schedule(["p1", "p3"]);
      takenToday("p1");
      expect((await load())[0].attendance).toMatchObject({
        todayExpected: 2,
        todayMissed: 1,
        missed: [{ startTime: "08:40" }],
      });
    });
  });

  it("sin gestión activa no lista a nadie", async () => {
    prisma.academicYear.findFirst.mockResolvedValue(null);
    expect((await service.list()).teachers).toEqual([]);
  });
});
