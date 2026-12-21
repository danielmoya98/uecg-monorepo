import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { AcademicStatus, Prisma } from "../../prisma/generated/client";
import { PrismaService } from "../prisma/prisma.service";
import { CloneStructureDto } from "./dto/clone-structure.dto";

const TEACHER = {
  select: {
    id: true,
    fullName: true,
    status: true,
    role: { select: { name: true } },
  },
} as const;

const SOURCE = {
  include: {
    advisor: TEACHER,
    baseRoom: { select: { isActive: true } },
    subjectAssignments: {
      include: {
        teacher: TEACHER,
        subject: { select: { name: true, isActive: true } },
      },
    },
    scheduleSlots: {
      include: {
        classPeriod: {
          select: { name: true, order: true, isActive: true, isBreak: true },
        },
        physicalSpace: { select: { isActive: true } },
      },
    },
  },
} satisfies Prisma.ClassroomDefaultArgs;

type SourceClassroom = Prisma.ClassroomGetPayload<typeof SOURCE>;
type SourceSlot = SourceClassroom["scheduleSlots"][number];

/** La misma regla que al asignar una materia a mano. */
const isActiveTeacher = (t: { status: string; role: { name: string } }) =>
  t.status === "ACTIVE" && t.role.name === "DOCENTE";
const keyOf = (c: {
  level: string;
  grade: string;
  section: string;
  shift: string;
}) => [c.level, c.grade, c.section, c.shift].join("|");
const usable = (s: SourceSlot) =>
  s.classPeriod.isActive &&
  !s.classPeriod.isBreak &&
  s.physicalSpace?.isActive !== false;

/**
 * Prepara una gestión con los cursos, la carga horaria y el horario de otra. Solo agrega lo que
 * falta: nunca cambia ni borra lo que la gestión destino ya tiene, así que se puede repetir.
 */
@Injectable()
export class CloneStructureService {
  private readonly logger = new Logger(CloneStructureService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async load(
    targetId: string,
    sourceId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    if (targetId === sourceId)
      throw new BadRequestException(
        "Elige una gestión distinta a la que estás preparando.",
      );
    const select = { id: true, year: true, status: true } as const;
    const [target, source] = await Promise.all([
      db.academicYear.findUnique({ where: { id: targetId }, select }),
      db.academicYear.findUnique({ where: { id: sourceId }, select }),
    ]);
    if (!target || !source)
      throw new NotFoundException("La gestión no existe. Actualiza la página.");
    if (target.status === AcademicStatus.CLOSED)
      throw new ConflictException(
        `La gestión ${target.year} está cerrada: ya no se puede cambiar.`,
      );
    const [from, into] = await Promise.all([
      db.classroom.findMany({
        where: { academicYearId: sourceId },
        ...SOURCE,
      }),
      db.classroom.findMany({
        where: { academicYearId: targetId },
        include: { subjectAssignments: true, scheduleSlots: true },
      }),
    ]);
    return { target, source, from, into };
  }

  /** Qué hay para copiar y qué necesita una decisión. No cambia nada. */
  async preview(targetId: string, sourceId: string) {
    const [{ target, source, from, into }, teachers] = await Promise.all([
      this.load(targetId, sourceId),
      this.prisma.user.findMany({
        where: { status: "ACTIVE", role: { name: "DOCENTE" } },
        select: { id: true, fullName: true },
        orderBy: { fullName: "asc" },
      }),
    ]);
    const existing = new Map(into.map((c) => [keyOf(c), c]));
    const added = from.filter((c) => !existing.has(keyOf(c)));
    const all = from.flatMap((c) => {
      const taken = new Set(
        existing.get(keyOf(c))?.subjectAssignments.map((a) => a.subjectId),
      );
      return c.subjectAssignments.map((a) => ({
        ...a,
        exists: taken.has(a.subjectId),
      }));
    });
    const pending = all.filter((a) => a.subject.isActive && !a.exists);

    const missing = new Map<
      string,
      { id: string; fullName: string; assignments: number }
    >();
    for (const { teacher } of pending) {
      if (isActiveTeacher(teacher)) continue;
      const row = missing.get(teacher.id) ?? {
        id: teacher.id,
        fullName: teacher.fullName,
        assignments: 0,
      };
      row.assignments++;
      missing.set(teacher.id, row);
    }
    return {
      source: { id: source.id, year: source.year },
      target: { id: target.id, year: target.year },
      classrooms: { total: from.length, existing: from.length - added.length },
      baseRooms: added.filter((c) => c.baseRoom?.isActive).length,
      advisors: added.filter((c) => c.advisor && isActiveTeacher(c.advisor))
        .length,
      assignments: {
        total: all.length,
        existing: all.filter((a) => a.exists).length,
        inactiveSubjects: all.filter((a) => !a.subject.isActive && !a.exists)
          .length,
      },
      slots: from.flatMap((c) => c.scheduleSlots).filter(usable).length,
      /** Docentes que ya no trabajan: hace falta elegir quién toma sus materias. */
      missingTeachers: [...missing.values()].sort((a, b) =>
        a.fullName.localeCompare(b.fullName, "es"),
      ),
      teachers,
    };
  }

  async apply(targetId: string, dto: CloneStructureDto) {
    const {
      cloneBaseRooms = true,
      cloneAdvisors = false,
      cloneAssignments = true,
      cloneSchedule = true,
    } = dto;
    const replacements = new Map(
      dto.replacements?.map((r) => [r.teacherId, r.replacementId]),
    );
    const substitutes = [...new Set(replacements.values())];
    const valid = substitutes.length
      ? await this.prisma.user.count({
          where: {
            id: { in: substitutes },
            status: "ACTIVE",
            role: { name: "DOCENTE" },
          },
        })
      : 0;
    if (valid !== substitutes.length)
      throw new BadRequestException(
        "Un reemplazo ya no es docente activo. Vuelve a abrir el asistente.",
      );

    const result = await this.prisma.$transaction(
      async (tx) => {
        // Dos personas copiando a la vez crearían los cursos dos veces.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('uecg_academic_year_status_lock'))`;
        const { target, source, from, into } = await this.load(
          targetId,
          dto.sourceYearId,
          tx,
        );
        if (!from.length)
          throw new BadRequestException(
            `La gestión ${source.year} no tiene cursos para copiar.`,
          );

        const existing = new Map(into.map((c) => [keyOf(c), c]));
        const classrooms: Prisma.ClassroomCreateManyInput[] = [];
        const assignments: Prisma.TeacherAssignmentCreateManyInput[] = [];
        const slots: Prisma.ScheduleSlotCreateManyInput[] = [];
        /** Asignación de origen → la que le corresponde en la gestión destino. */
        const placed = new Map<
          string,
          { id: string; classroomId: string; teacherId: string }
        >();
        let withoutTeacher = 0;

        for (const c of from) {
          const found = existing.get(keyOf(c));
          const classroomId = found?.id ?? randomUUID();
          if (!found) {
            classrooms.push({
              id: classroomId,
              academicYearId: targetId,
              level: c.level,
              grade: c.grade,
              section: c.section,
              shift: c.shift,
              capacity: c.capacity,
              baseRoomId:
                cloneBaseRooms && c.baseRoom?.isActive ? c.baseRoomId : null,
              advisorId:
                cloneAdvisors && c.advisor && isActiveTeacher(c.advisor)
                  ? c.advisorId
                  : null,
            });
          }
          if (!cloneAssignments) continue;
          for (const a of c.subjectAssignments) {
            // Si la materia ya tiene docente en la gestión destino, ese manda.
            const own = found?.subjectAssignments.find(
              (x) => x.subjectId === a.subjectId,
            );
            if (own) {
              placed.set(a.id, own);
              continue;
            }
            if (!a.subject.isActive) continue;
            const teacherId = isActiveTeacher(a.teacher)
              ? a.teacherId
              : replacements.get(a.teacherId);
            if (!teacherId) {
              withoutTeacher++;
              continue;
            }
            const created = {
              id: randomUUID(),
              classroomId,
              subjectId: a.subjectId,
              teacherId,
            };
            assignments.push(created);
            placed.set(a.id, created);
          }
        }

        /** Periodos que no entran: ese día y hora el docente o el ambiente ya está ocupado. */
        const clashes: {
          grade: string;
          section: string;
          level: string;
          subject: string;
          dayOfWeek: number;
          period: string;
        }[] = [];
        if (cloneAssignments && cloneSchedule) {
          const busy = new Set<string>();
          const marks = (s: {
            dayOfWeek: number;
            classPeriodId: string;
            classroomId: string;
            teacherId: string;
            physicalSpaceId?: string | null;
          }) =>
            [s.classroomId, s.teacherId, s.physicalSpaceId]
              .filter(Boolean)
              .map((who) => `${who}|${s.dayOfWeek}|${s.classPeriodId}`);
          const filled = new Set<string>();
          for (const s of into.flatMap((c) => c.scheduleSlots)) {
            marks(s).forEach((m) => busy.add(m));
            filled.add(marks(s)[0]);
          }

          const all = from
            .flatMap((c) => c.scheduleSlots.map((s) => ({ c, s })))
            .sort(
              (a, b) =>
                a.s.dayOfWeek - b.s.dayOfWeek ||
                a.s.classPeriod.order - b.s.classPeriod.order,
            );
          for (const { c, s } of all) {
            const to = placed.get(s.teacherAssignmentId);
            if (!to || !usable(s)) continue;
            const slot = {
              academicYearId: targetId,
              dayOfWeek: s.dayOfWeek,
              classPeriodId: s.classPeriodId,
              teacherAssignmentId: to.id,
              classroomId: to.classroomId,
              teacherId: to.teacherId,
              physicalSpaceId: s.physicalSpaceId,
            };
            // Ese periodo del curso ya está armado en la gestión destino: no es un choque.
            if (filled.has(marks(slot)[0])) continue;
            const own = marks(slot);
            if (own.some((m) => busy.has(m))) {
              clashes.push({
                level: c.level,
                grade: c.grade,
                section: c.section,
                subject:
                  c.subjectAssignments.find(
                    (a) => a.id === s.teacherAssignmentId,
                  )?.subject.name ?? "",
                dayOfWeek: s.dayOfWeek,
                period: s.classPeriod.name,
              });
              continue;
            }
            own.forEach((m) => busy.add(m));
            slots.push(slot);
          }
        }

        await tx.classroom.createMany({ data: classrooms });
        await tx.teacherAssignment.createMany({ data: assignments });
        await tx.scheduleSlot.createMany({ data: slots });
        return {
          sourceYear: source.year,
          targetYear: target.year,
          classrooms: classrooms.length,
          assignments: assignments.length,
          slots: slots.length,
          /** Lo que quedó para completar a mano. */
          withoutTeacher,
          clashes,
        };
      },
      { timeout: 30_000 },
    );
    this.logger.log(
      `Estructura copiada de ${result.sourceYear} a ${result.targetYear}: ${result.classrooms} cursos, ${result.assignments} materias y ${result.slots} periodos.`,
    );
    return result;
  }
}
