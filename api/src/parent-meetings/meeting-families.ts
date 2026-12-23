import type { Prisma } from "../../prisma/generated/client";
import { CURRENT_ENROLLMENT } from "../common/account-standing";

export type FamilyAnswer = "YES" | "NO" | "PENDING";

export const PERSON = {
  names: true,
  lastNamePaterno: true,
  lastNameMaterno: true,
} as const;

export const fullName = (p: {
  names: string;
  lastNamePaterno: string | null;
  lastNameMaterno: string | null;
}) => [p.lastNamePaterno, p.lastNameMaterno, p.names].filter(Boolean).join(" ");

/** La hora de la reunión es de Bolivia (UTC-4, sin cambio de horario). */
export const startsAt = (m: { date: Date; time: string }) =>
  new Date(`${m.date.toISOString().slice(0, 10)}T${m.time}:00-04:00`);

/** Inscripciones que convoca la reunión. Los inscritos después quedan convocados solos. */
export const invitedWhere = (m: {
  academicYearId: string;
  byClassroom: boolean;
  classrooms: { classroomId: string }[];
}): Prisma.EnrollmentWhereInput => ({
  ...CURRENT_ENROLLMENT,
  academicYearId: m.academicYearId,
  ...(m.byClassroom && {
    classroomId: { in: m.classrooms.map((c) => c.classroomId) },
  }),
});

/** Responde la familia: con un tutor que asista, basta. */
export function familyAnswer(
  replies: ({ attending: boolean | null } | undefined)[],
): FamilyAnswer {
  if (replies.some((r) => r?.attending === true)) return "YES";
  return replies.some((r) => r?.attending === false) ? "NO" : "PENDING";
}
