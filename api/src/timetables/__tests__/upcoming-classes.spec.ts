import { DaySeasons } from "../../calendar-seasons/calendar-seasons.service";
import { classesOn } from "../upcoming-classes";

const MONDAY = "2027-03-15";
const slot = (
  id: string,
  startTime: string,
  endTime: string,
  extra: object = {},
) => ({
  dayOfWeek: 1,
  teacherAssignmentId: "fisica",
  teacherAssignment: {
    subject: { name: "Física" },
    teacher: { fullName: "Ana" },
  },
  classPeriod: { id, shift: "MANANA", startTime, endTime, isBreak: false },
  classroom: { grade: "PRIMERO", section: "A" },
  physicalSpace: { name: "Aula 3" },
  ...extra,
});
const on = (slots: any[], seasons: any[] = [], teacher = false) =>
  classesOn(MONDAY, slots, new DaySeasons(MONDAY, seasons), teacher);

describe("Próximas clases para el widget", () => {
  it("junta los periodos seguidos de una materia, no los separados por un recreo", () => {
    const list = on([
      slot("3", "09:40", "10:20"),
      slot("2", "08:40", "09:20"),
      slot("1", "08:00", "08:40"),
      { ...slot("0", "09:20", "09:40"), teacherAssignment: null },
      { ...slot("4", "08:00", "08:40"), dayOfWeek: 2 },
    ]);
    expect(list.map((c) => [c.startsAt, c.endsAt])).toEqual([
      ["2027-03-15T08:00:00-04:00", "2027-03-15T09:20:00-04:00"],
      ["2027-03-15T09:40:00-04:00", "2027-03-15T10:20:00-04:00"],
    ]);
    expect(list[0]).toMatchObject({ subject: "Física", room: "Aula 3" });
  });

  it("usa la hora de invierno y respeta la suspensión del turno", () => {
    const day = new Date(`${MONDAY}T00:00:00Z`);
    const season = (type: string, shift: string, periods: object[] = []) => ({
      id: "s",
      type,
      name: "x",
      startDate: day,
      endDate: day,
      shift,
      periods,
    });
    const slots = [slot("1", "08:00", "08:40")];
    const winter = season("WINTER_SCHEDULE", "MANANA", [
      { classPeriodId: "1", startTime: "08:30", endTime: "09:00" },
    ]);
    expect(on(slots, [winter])[0].startsAt).toContain("T08:30");
    expect(on(slots, [season("CLASS_SUSPENSION", "MANANA")])).toEqual([]);
    expect(on(slots, [season("CLASS_SUSPENSION", "TARDE")])).toHaveLength(1);
  });

  it("con suplente, el estudiante ve quién la dicta y el titular no la tiene", () => {
    const covered = [
      slot("1", "08:00", "08:40", { coveredBy: { substituteName: "Beto" } }),
    ];
    expect(on(covered)[0].teacher).toBe("Beto");
    expect(on(covered, [], true)).toEqual([]);
  });
});
