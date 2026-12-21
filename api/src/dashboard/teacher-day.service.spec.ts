import { TeacherDayService } from "./teacher-day.service";

const user = { userId: "doc" } as any;
const block = (id: string, startTime: string, endTime: string, over = {}) => ({
  id,
  classroomId: `c-${id}`,
  teacherAssignmentId: `a-${id}`,
  startTime,
  endTime,
  classPeriodIds: [`${id}1`, `${id}2`],
  coveredBy: null,
  ...over,
});

describe("TeacherDayService", () => {
  let days: Record<string, any[]>;
  let noClassesToday: string | null;
  let holidays: string[];
  let taken: any[];
  let prisma: any;
  let service: TeacherDayService;

  beforeEach(() => {
    // Miércoles 12 de mayo de 2027, 10:00 en Bolivia.
    jest.useFakeTimers({ now: new Date("2027-05-12T14:00:00Z") });
    noClassesToday = null;
    holidays = [];
    taken = [];
    days = {
      "2027-05-12": [
        block("m", "08:00", "09:20"),
        block("n", "09:20", "10:40"),
        block("t", "11:00", "12:20"),
      ],
    };
    prisma = {
      attendanceRecord: { findMany: jest.fn(async () => taken) },
      academicYear: {
        findFirst: jest.fn(async () => ({
          id: "y",
          startDate: new Date("2027-02-01"),
          endDate: new Date("2027-12-03"),
        })),
      },
      holiday: {
        findMany: jest.fn(async () =>
          holidays.map((d) => ({
            id: d,
            name: "Feriado",
            date: new Date(d),
            academicYearId: "y",
            isRecurring: false,
          })),
        ),
      },
    };
    service = new TeacherDayService(
      prisma,
      { getDailySchedule: jest.fn(async (d: string) => days[d] ?? []) } as any,
      {
        list: jest.fn(async () => ({
          noClassesToday,
          windowDays: 14,
          trimester: null,
          teachers: [
            {
              teacherId: "otro",
              attendance: { missed: [{ date: "2027-05-10" }] },
              grades: { pending: [{}] },
            },
            {
              teacherId: "doc",
              attendance: {
                missed: [{ date: "2027-05-12" }, { date: "2027-05-11" }],
              },
              grades: { pending: [{ assignmentId: "a-m" }] },
            },
          ],
        })),
      } as any,
      {
        list: jest.fn(async () => ({
          students: [{ level: "URGENT" }, { level: "WATCH" }],
        })),
      } as any,
      { forDay: jest.fn(async () => ({ closure: () => null })) } as any,
    );
  });
  afterEach(() => jest.useRealTimers());

  it("marca cada clase según la hora y si ya se pasó lista en alguno de sus periodos", async () => {
    taken = [{ classPeriodId: "m2", enrollment: { classroomId: "c-m" } }];
    const r = await service.get(user);
    expect(r.classes.map((c) => [c.status, c.attendance])).toEqual([
      ["DONE", "TAKEN"],
      ["NOW", "PENDING"],
      ["UPCOMING", "UPCOMING"],
    ]);
    expect(r.next).toBeNull();
    // Ni el cierre automático ni las licencias cuentan como lista tomada.
    expect(
      prisma.attendanceRecord.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      method: { not: "SYSTEM_AUTO" },
      status: { not: "EXCUSED" },
    });
  });

  it("solo devuelve lo propio, y lo de hoy no se repite como atrasado", async () => {
    const r = await service.get(user);
    expect(r.missedAttendance).toEqual([{ date: "2027-05-11" }]);
    expect(r.pendingGrades).toEqual([{ assignmentId: "a-m" }]);
    expect(r.atRisk).toEqual({ total: 2, urgent: 1 });
  });

  it("la clase que cubre un suplente no queda pendiente", async () => {
    days["2027-05-12"] = [
      block("m", "08:00", "09:20", { coveredBy: "Suplente" }),
    ];
    const [c] = (await service.get(user)).classes;
    expect(c.attendance).toBe("COVERED");
  });

  it("en feriado no hay clases y busca la próxima saltando otro feriado y el fin de semana", async () => {
    noClassesToday = "Feriado";
    holidays = ["2027-05-13"];
    days["2027-05-13"] = [block("j", "08:00", "09:20")];
    days["2027-05-15"] = [block("s", "08:00", "09:20")];
    days["2027-05-17"] = [
      block("x", "08:00", "09:20", { coveredBy: "Suplente" }),
      block("l", "09:20", "10:40"),
    ];
    const r = await service.get(user);
    expect(r.classes).toEqual([]);
    expect(r.next).toMatchObject({ id: "l", date: "2027-05-17" });
  });
});
