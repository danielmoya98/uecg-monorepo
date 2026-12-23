import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import type { AuthenticatedUser } from "../auth/interfaces/authenticated-user.interface";
import { CURRENT_ENROLLMENT } from "../common/account-standing";
import { FilesService } from "../files/files.service";
import { assertGradeAccess, isGradePowerUser } from "../grades/grade-access";
import { PrismaService } from "../prisma/prisma.service";
import { SystemNotificationsService } from "../system-notifications/system-notifications.service";
import type { SubmitHomeworkDto } from "./agenda.dto";

const ASSIGNMENT = {
  select: {
    id: true,
    teacherId: true,
    classroomId: true,
    subject: { select: { name: true } },
    classroom: { select: { academicYear: { select: { status: true } } } },
  },
} as const;

interface Submission {
  id: string;
  text: string | null;
  fileId: string | null;
  submittedAt: Date;
  feedback: string | null;
  feedbackAt: Date | null;
}

/** Tareas que se entregan por la app. La nota no sale de aquí: el docente la pone donde siempre. */
@Injectable()
export class HomeworkService {
  private readonly logger = new Logger(HomeworkService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  // ───────────── Estudiante y familia ─────────────

  async mine(user: AuthenticatedUser) {
    return this.forEnrollment(await this.ownEnrollment(user), true);
  }

  async forStudent(studentId: string, user: AuthenticatedUser) {
    if (!isGradePowerUser(user) && !(await this.isGuardian(studentId, user)))
      throw new ForbiddenException(
        "No tienes vinculación familiar registrada con este estudiante.",
      );
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { studentId, ...CURRENT_ENROLLMENT },
      select: { id: true, classroomId: true },
    });
    return this.forEnrollment(enrollment, false);
  }

  /** Entrega o cambia lo entregado. `saveDocument` guarda el archivo solo si la entrega es válida. */
  async submit(
    agendaItemId: string,
    dto: SubmitHomeworkDto,
    user: AuthenticatedUser,
    saveDocument?: () => Promise<{ id: string }>,
  ) {
    const enrollment = await this.ownEnrollment(user);
    const item =
      enrollment &&
      (await this.prisma.agendaItem.findFirst({
        where: {
          id: agendaItemId,
          submitBy: { not: null },
          teacherAssignment: { classroomId: enrollment.classroomId },
        },
        select: {
          submitBy: true,
          acceptsLate: true,
          submissions: { where: { enrollmentId: enrollment.id } },
        },
      }));
    if (!item) throw new NotFoundException("Esa tarea ya no está disponible.");
    const previous = item.submissions[0];
    const now = new Date();
    if (!canSubmit(item, previous, now))
      throw new ConflictException(
        previous
          ? "El plazo terminó: tu entrega ya no se puede cambiar."
          : "El plazo de entrega terminó.",
      );

    const text = dto.text || null;
    const kept = dto.removeDocument ? null : (previous?.fileId ?? null);
    if (!text && !saveDocument && !kept)
      throw new BadRequestException("Escribe algo o adjunta un documento.");

    const fileId = saveDocument ? (await saveDocument()).id : kept;
    const data = { text, fileId, submittedAt: now };
    const key = { agendaItemId, enrollmentId: enrollment.id };
    try {
      await this.prisma.homeworkSubmission.upsert({
        where: { agendaItemId_enrollmentId: key },
        create: { ...key, ...data },
        update: data,
      });
    } catch (e) {
      if (saveDocument && fileId) await this.discard(fileId);
      throw e;
    }
    if (previous?.fileId && previous.fileId !== fileId)
      await this.discard(previous.fileId);
    return { submittedAt: now, late: now > item.submitBy! };
  }

  /** `null` sin inscripción vigente: puede consultar, pero no tiene tareas. */
  private async ownEnrollment(user: AuthenticatedUser) {
    return this.prisma.enrollment.findFirst({
      where: { student: { user: { id: user.userId } }, ...CURRENT_ENROLLMENT },
      select: { id: true, classroomId: true },
    });
  }

  private async forEnrollment(
    enrollment: { id: string; classroomId: string } | null,
    own: boolean,
  ) {
    if (!enrollment) return [];
    const items = await this.prisma.agendaItem.findMany({
      where: {
        submitBy: { not: null },
        teacherAssignment: { classroomId: enrollment.classroomId },
      },
      select: {
        id: true,
        title: true,
        notes: true,
        submitBy: true,
        acceptsLate: true,
        teacherAssignment: { select: { subject: { select: { name: true } } } },
        submissions: { where: { enrollmentId: enrollment.id } },
      },
      orderBy: { submitBy: "desc" },
    });
    const now = new Date();
    return items.map(({ teacherAssignment, submissions, ...item }) => ({
      ...item,
      subject: teacherAssignment.subject.name,
      canSubmit: own && canSubmit(item, submissions[0], now),
      submission: submissions[0] ? view(submissions[0], item.submitBy!) : null,
    }));
  }

  private async isGuardian(studentId: string, user: AuthenticatedUser) {
    return !!(await this.prisma.studentGuardian.findFirst({
      where: { studentId, guardian: { user: { id: user.userId } } },
      select: { studentId: true },
    }));
  }

  /** Un archivo que no se pudo borrar ahora lo borra la limpieza diaria. */
  private discard(fileId: string) {
    return this.files
      .remove(fileId)
      .catch((e) =>
        this.logger.warn(`Quedó suelto el archivo ${fileId}: ${String(e)}`),
      );
  }

  // ───────────── Docente ─────────────

  /** Las tareas de una materia que se entregan por la app, con cuántos entregaron. */
  async forAssignment(teacherAssignmentId: string, user: AuthenticatedUser) {
    const assignment = await this.prisma.teacherAssignment.findUnique({
      where: { id: teacherAssignmentId },
      ...ASSIGNMENT,
    });
    if (!assignment)
      throw new NotFoundException("Asignación docente no encontrada.");
    await assertGradeAccess(this.prisma, assignment, user, "read");
    const enrollment = {
      classroomId: assignment.classroomId,
      ...CURRENT_ENROLLMENT,
    };
    const [students, items] = await Promise.all([
      this.prisma.enrollment.count({ where: enrollment }),
      this.prisma.agendaItem.findMany({
        where: { teacherAssignmentId, submitBy: { not: null } },
        select: {
          id: true,
          title: true,
          submitBy: true,
          acceptsLate: true,
          submissions: {
            where: { enrollment },
            select: { submittedAt: true, feedbackAt: true },
          },
        },
        orderBy: { submitBy: "desc" },
      }),
    ]);
    return items.map(({ submissions, ...item }) => ({
      ...item,
      students,
      submitted: submissions.length,
      toReview: submissions.filter((s) => !isReviewed(s)).length,
    }));
  }

  /** Todo el curso: quién entregó, qué, y quién falta. */
  async submissions(agendaItemId: string, user: AuthenticatedUser) {
    const item = await this.prisma.agendaItem.findFirst({
      where: { id: agendaItemId, submitBy: { not: null } },
      include: { teacherAssignment: ASSIGNMENT, submissions: true },
    });
    if (!item) throw new NotFoundException("Esa tarea ya no está disponible.");
    const assignment = item.teacherAssignment;
    await assertGradeAccess(this.prisma, assignment, user, "read");
    const [canReview, enrollments] = await Promise.all([
      assertGradeAccess(this.prisma, assignment, user, "write").then(
        () => assignment.classroom.academicYear.status === "ACTIVE",
        () => false,
      ),
      this.prisma.enrollment.findMany({
        where: { classroomId: assignment.classroomId, ...CURRENT_ENROLLMENT },
        select: {
          id: true,
          student: {
            select: {
              names: true,
              lastNamePaterno: true,
              lastNameMaterno: true,
            },
          },
        },
        orderBy: [
          { student: { lastNamePaterno: "asc" } },
          { student: { lastNameMaterno: "asc" } },
          { student: { names: "asc" } },
        ],
      }),
    ]);
    const byEnrollment = new Map(
      item.submissions.map((s) => [s.enrollmentId, s]),
    );
    return {
      id: item.id,
      title: item.title,
      notes: item.notes,
      submitBy: item.submitBy,
      acceptsLate: item.acceptsLate,
      canReview,
      students: enrollments.map(({ id, student: s }) => {
        const submission = byEnrollment.get(id);
        return {
          enrollmentId: id,
          name: [s.lastNamePaterno, s.lastNameMaterno, s.names]
            .filter(Boolean)
            .join(" "),
          submission: submission ? view(submission, item.submitBy!) : null,
        };
      }),
    };
  }

  async giveFeedback(id: string, feedback: string, user: AuthenticatedUser) {
    const submission = await this.reviewable(id, user);
    await this.prisma.homeworkSubmission.update({
      where: { id },
      data: { feedback, feedbackAt: new Date() },
    });
    const { title, teacherAssignment } = submission.agendaItem;
    const student = submission.enrollment.student.user;
    // El aviso no demora ni tumba el guardado.
    if (student?.status === "ACTIVE")
      void this.notifications
        .createInBatches([
          {
            userId: student.id,
            dto: {
              type: "INFO",
              category: "ACADEMIC",
              title: `Comentario en tu tarea de ${teacherAssignment.subject.name}`,
              message: `Tu docente comentó «${title}».`,
              metadata: { type: "HOMEWORK_FEEDBACK" },
            },
          },
        ])
        .catch((e) =>
          this.logger.error(`No se avisó el comentario ${id}: ${String(e)}`),
        );
    return { id };
  }

  /** Para borrar el archivo: solo quien puede revisar (por ejemplo, si se ve un rostro). */
  async removableDocumentId(id: string, user: AuthenticatedUser) {
    return (await this.reviewable(id, user)).fileId;
  }

  /** Para abrirlo: el estudiante, sus tutores y quien ve las notas de la materia. */
  async documentId(id: string, user: AuthenticatedUser) {
    const submission = await this.find(id);
    const { student } = submission.enrollment;
    if (
      student.user?.id !== user.userId &&
      !(await this.isGuardian(student.id, user))
    )
      await assertGradeAccess(
        this.prisma,
        submission.agendaItem.teacherAssignment,
        user,
        "read",
      );
    return submission.fileId;
  }

  private async reviewable(id: string, user: AuthenticatedUser) {
    const submission = await this.find(id);
    const assignment = submission.agendaItem.teacherAssignment;
    await assertGradeAccess(this.prisma, assignment, user, "write");
    if (assignment.classroom.academicYear.status !== "ACTIVE")
      throw new BadRequestException("Solo se revisa en la gestión activa.");
    return submission;
  }

  private async find(id: string) {
    const submission = await this.prisma.homeworkSubmission.findUnique({
      where: { id },
      select: {
        fileId: true,
        agendaItem: {
          select: { title: true, teacherAssignment: ASSIGNMENT },
        },
        enrollment: {
          select: {
            student: {
              select: {
                id: true,
                user: { select: { id: true, status: true } },
              },
            },
          },
        },
      },
    });
    if (!submission) throw new NotFoundException("Esa entrega ya no existe.");
    return submission;
  }
}

/** Hasta la hora límite. Después, solo si se aceptan tardías y no hay ya una a tiempo que perder. */
function canSubmit(
  item: { submitBy: Date | null; acceptsLate: boolean },
  previous: { submittedAt: Date } | undefined,
  now: Date,
) {
  if (now <= item.submitBy!) return true;
  return (
    item.acceptsLate && (!previous || previous.submittedAt > item.submitBy!)
  );
}

/** Si cambió la entrega después del comentario, hay que volver a mirarla. */
const isReviewed = (s: { submittedAt: Date; feedbackAt: Date | null }) =>
  !!s.feedbackAt && s.feedbackAt >= s.submittedAt;

const view = (s: Submission, submitBy: Date) => ({
  id: s.id,
  text: s.text,
  hasDocument: !!s.fileId,
  submittedAt: s.submittedAt,
  late: s.submittedAt > submitBy,
  feedback: s.feedback,
  reviewed: isReviewed(s),
});
