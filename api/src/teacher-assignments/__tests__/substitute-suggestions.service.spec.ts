import { SubstituteSuggestionsService } from "../substitute-suggestions.service";

const D = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const period = (
  id: string,
  startTime: string,
  endTime: string,
  shift = "MANANA",
) => ({
  id,
  name: id,
  startTime,
  endTime,
  shift,
});
const P1 = period("1er Periodo", "08:00", "08:40");
const P2 = period("2do Periodo", "08:40", "09:20");
// Periodo de otro turno que se cruza con el segundo.
const LATE = period("Tarde", "09:00", "09:40", "TARDE");
const slot = (
  teacherId: string,
  id: string,
  classPeriod: object,
  dayOfWeek = 1,
) => ({
  dayOfWeek,
  teacherAssignmentId: id,
  classPeriod,
  teacherAssignment: { teacherId, subject: { name: id } },
  classroom: { grade: "TERCERO", section: "B", level: "SECUNDARIA" },
});
const cover = (teacherAssignmentId: string, from: string, to: string) => ({
  teacherAssignmentId,
  originalTeacherId: from,
  substituteTeacherId: to,
  startDate: D("2027-03-01"),
  endDate: D("2027-03-01"),
});

describe("Sugerir suplentes", () => {
  let data: Record<string, any[]>;
  const suggest = (startDate = "2027-03-01", endDate = startDate) => {
    const table = (name: string) => ({
      findMany: jest.fn(() => Promise.resolve(data[name])),
    });
    const prisma = {
      teacherAssignment: {
        ...table("assignments"),
        findUnique: jest.fn().mockResolvedValue({
          teacherId: "titular",
          classroomId: "c1",
          subject: { name: "Física" },
          classroom: {
            academicYear: {
              id: "y",
              startDate: D("2027-02-01"),
              endDate: D("2027-11-30"),
            },
          },
        }),
      },
      user: table("users"),
      scheduleSlot: table("slots"),
      teacherSubstitution: table("subs"),
      holiday: table("holidays"),
      calendarSeason: table("seasons"),
    };
    return new SubstituteSuggestionsService(prisma as any).suggest({
      teacherAssignmentId: "fisica",
      startDate,
      endDate,
    });
  };
  const users = (...ids: string[]) =>
    (data.users = ids.map((id) => ({ id, fullName: id })));

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date("2027-02-20T15:00:00Z") });
    data = {
      users: [],
      assignments: [],
      subs: [],
      holidays: [],
      seasons: [],
      slots: [slot("titular", "fisica", P1), slot("titular", "fisica", P2)],
    };
  });
  afterEach(() => jest.useRealTimers());

  it("primero los libres: misma materia, mismo curso, en el colegio y menos carga", async () => {
    users("ocupado", "libre", "colegio", "curso", "materia");
    data.slots.push(
      slot("ocupado", "Química", P1),
      slot("colegio", "Música", period("5to Periodo", "11:00", "11:40")),
    );
    data.assignments = [
      { teacherId: "curso", classroomId: "c1", subject: { name: "Arte" } },
      { teacherId: "materia", classroomId: "c9", subject: { name: "Física" } },
    ];
    const res = await suggest();
    expect(res.candidates.map((c) => c.id)).toEqual([
      "materia",
      "curso",
      "colegio",
      "libre",
      "ocupado",
    ]);
    expect(res).toMatchObject({ lessonDays: 1, lessonCount: 2 });
    expect(res.candidates[4]).toMatchObject({
      busyLessons: 1,
      conflicts: [
        {
          dayOfWeek: 1,
          periodName: "1er Periodo",
          reason: "OWN",
          subject: "Química",
        },
      ],
    });
  });

  it("cuenta suplencias, ausencias y choques entre turnos", async () => {
    users("suple", "ausente", "tarde");
    data.slots.push(
      slot("ausente", "Lengua", P1),
      slot("tarde", "Inglés", LATE),
    );
    data.subs = [cover("Lengua", "ausente", "suple")];
    const byId = Object.fromEntries(
      (await suggest()).candidates.map((c) => [c.id, c]),
    );
    expect(byId.suple.conflicts.map((c) => c.reason)).toEqual(["COVERING"]);
    expect(byId.ausente).toMatchObject({ busyLessons: 2 });
    expect(byId.ausente.conflicts[0].reason).toBe("ABSENT");
    expect(byId.tarde.conflicts.map((c) => c.periodName)).toEqual([
      "2do Periodo",
    ]);
  });

  it("no cuenta feriados, descansos ni días pasados, y no repite el mismo choque", async () => {
    users("ocupado");
    data.slots.push(slot("ocupado", "Química", P1));
    data.holidays = [
      { id: "h", name: "Feriado", date: D("2027-03-08"), isRecurring: false },
    ];
    data.seasons = [
      {
        id: "s",
        type: "PEDAGOGICAL_BREAK",
        name: "Descanso",
        shift: null,
        startDate: D("2027-03-15"),
        endDate: D("2027-03-19"),
        periods: [],
      },
    ];
    // Lunes 15/2 ya pasó; quedan 22/2, 1/3 y 22/3.
    const res = await suggest("2027-02-15", "2027-03-22");
    expect(res).toMatchObject({ lessonDays: 3, lessonCount: 6 });
    expect(res.candidates[0].busyLessons).toBe(3);
    expect(res.candidates[0].conflicts).toHaveLength(1);
  });

  it("rechaza fechas al revés", async () => {
    await expect(suggest("2027-03-02", "2027-03-01")).rejects.toThrow(
      "posterior",
    );
  });
});
