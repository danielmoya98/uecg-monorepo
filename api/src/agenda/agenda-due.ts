import type { PrismaService } from "../prisma/prisma.service";

export interface DueItem {
  classroomId: string;
  /** «Examen de Física». */
  label: string;
  title: string;
  /** Inscripciones que ya entregaron o están exentas: no hace falta recordarles. */
  done: Set<string>;
}

export const agendaLabel = (kind: string, subject: string) =>
  `${kind === "EXAM" ? "Examen" : "Tarea"} de ${subject}`;

const COURSE = {
  select: { classroomId: true, subject: { select: { name: true } } },
};

/** Exámenes, tareas y entregas del cuaderno pedagógico que caen ese día. */
export async function dueOn(
  prisma: PrismaService,
  academicYearId: string,
  date: Date,
): Promise<DueItem[]> {
  const teacherAssignment = { classroom: { academicYearId } };
  const [agenda, activities] = await Promise.all([
    prisma.agendaItem.findMany({
      where: { date, teacherAssignment },
      select: {
        kind: true,
        title: true,
        teacherAssignment: COURSE,
        submissions: { select: { enrollmentId: true } },
      },
      orderBy: [{ kind: "asc" }, { createdAt: "asc" }],
    }),
    prisma.continuousAssessmentItem.findMany({
      where: { dueDate: date, kind: "ACTIVITY", teacherAssignment },
      select: {
        title: true,
        teacherAssignment: COURSE,
        scores: { select: { enrollmentId: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return [
    ...agenda.map((i) => ({
      classroomId: i.teacherAssignment.classroomId,
      label: agendaLabel(i.kind, i.teacherAssignment.subject.name),
      title: i.title,
      done: new Set(i.submissions.map((s) => s.enrollmentId)),
    })),
    ...activities.map((i) => ({
      classroomId: i.teacherAssignment.classroomId,
      label: `Entrega de ${i.teacherAssignment.subject.name}`,
      title: i.title,
      done: new Set(i.scores.map((s) => s.enrollmentId)),
    })),
  ];
}
