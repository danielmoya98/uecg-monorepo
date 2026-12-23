import {
  type DaySeasons,
  fromIso,
} from "../calendar-seasons/calendar-seasons.service";

/** Alcanza para que el widget siga bien aunque no se abra la app en unos días. */
export const UPCOMING_DAYS = 14;

export interface UpcomingClass {
  startsAt: string;
  endsAt: string;
  subject: string;
  room: string | null;
  /** Quién la dicta ese día: el suplente, si lo hay. */
  teacher: string | null;
  grade: string | null;
  section: string | null;
}

/** Clases de un día, en orden. Los periodos seguidos de la misma materia son una sola clase. */
export function classesOn(
  date: string,
  slots: any[],
  seasons: DaySeasons,
  forTeacher: boolean,
): UpcomingClass[] {
  const weekday = fromIso(date).getUTCDay() || 7;
  const timed = slots
    .filter(
      (s) =>
        s.dayOfWeek === weekday &&
        s.teacherAssignment &&
        s.classPeriod &&
        !s.classPeriod.isBreak &&
        !seasons.closure(s.classPeriod.shift) &&
        // Al titular, ese día lo cubre su suplente.
        !(forTeacher && s.coveredBy),
    )
    .map((slot) => ({ slot, ...seasons.time(slot.classPeriod) }))
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const blocks: typeof timed = [];
  for (const current of timed) {
    const previous = blocks[blocks.length - 1];
    if (
      previous &&
      previous.endTime === current.startTime &&
      previous.slot.teacherAssignmentId === current.slot.teacherAssignmentId &&
      previous.slot.physicalSpace?.name === current.slot.physicalSpace?.name
    )
      previous.endTime = current.endTime;
    else blocks.push(current);
  }
  return blocks.map(({ slot, startTime, endTime }) => ({
    startsAt: `${date}T${startTime}:00-04:00`,
    endsAt: `${date}T${endTime}:00-04:00`,
    subject: slot.teacherAssignment.subject.name,
    room: slot.physicalSpace?.name ?? null,
    teacher:
      slot.coveredBy?.substituteName ??
      slot.teacherAssignment.teacher?.fullName ??
      null,
    grade: slot.classroom?.grade ?? null,
    section: slot.classroom?.section ?? null,
  }));
}
