import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Logger,
  InternalServerErrorException,
  ForbiddenException,
  ConflictException,
  Inject,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { IdentityService } from '../identity/identity.service';
import {
  Shift,
  AttendanceStatus,
  AttendanceMethod,
  SubstitutionStatus,
} from '../../prisma/generated/client';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { SystemPermissions } from '../auth/constants/permissions.constant'; // 🔥 Tu Enum Oficial
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { BulkAttendanceDto } from './dto/bulk-attendance.dto';
import { classifyDay, tallyDays } from './day-status';
import { RegisterAttendanceDto } from './dto/register-attendance.dto';
import { ManualAttendanceDto } from './dto/manual-attendance.dto';
import { CreateJustificationRangeDto } from './dto/create-justification-range.dto';
import { CreateHolidayDto } from './dto/create-holiday.dto';

import { InstitutionConfigService } from '../institutions/institution-config.service';
import {
  CalendarSeasonsService,
  toIso,
} from '../calendar-seasons/calendar-seasons.service';

/** Marca que deja el personal al justificar fuera de los 5 días hábiles. */
const OUT_OF_TIME_TAG = '[Fuera de plazo]';

@Injectable()
export class AttendanceService {
  private readonly logger = new Logger(AttendanceService.name);

  constructor(
    private prisma: PrismaService,
    private identityService: IdentityService,
    private eventEmitter: EventEmitter2, // 🔥 Reemplaza a FirebaseService
    private institutionConfig: InstitutionConfigService, // 🔥 Inyección Unificada
    @Inject(CACHE_MANAGER) private cacheManager: Cache, // 🔥 Para evitar saturar la BD
    private seasons: CalendarSeasonsService, // 📅 Descanso pedagógico / horario de invierno
  ) {}

  // ==========================================
  // HELPER: FECHAS SEGURAS (TIMEZONE FIX)
  // ==========================================
  // Resuelve el bug de UTC donde a las 20:00 hrs de Bolivia ya marcaba como el día siguiente
  private getSafeLocalDate(dateInput: Date | string): Date {
    // Una fecha de calendario "YYYY-MM-DD" ya ES el día: no se reinterpreta en hora local
    // (en UTC-4 terminaba guardada como el día anterior).
    if (typeof dateInput === 'string') {
      const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput);
      if (m) return new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00.000Z`);
    }
    const d = new Date(dateInput);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
  }

  /**
   * Fecha de calendario "YYYY-MM-DD" -> medianoche UTC de ESE mismo día.
   * (getSafeLocalDate relee el día en hora local del servidor, y en UTC-4 un
   * "2026-11-26" terminaba guardado como el 25.)
   */
  private parseCalendarDate(input: string): Date {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(input);
    return m
      ? new Date(`${m[1]}-${m[2]}-${m[3]}T00:00:00.000Z`)
      : this.getSafeLocalDate(input);
  }

  /** Hoy en Bolivia (America/La_Paz) a medianoche UTC, como las fechas de asistencia. */
  private boliviaToday(): Date {
    const iso = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/La_Paz',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return new Date(`${iso}T00:00:00.000Z`);
  }

  /**
   * La asistencia solo se registra para días que ya ocurrieron y que caen dentro
   * de la gestión del curso (no se adelantan faltas ni se cargan fuera del año).
   */
  private assertRecordableDate(
    dateOnly: Date,
    year: { startDate: Date; endDate: Date },
  ) {
    if (dateOnly.getTime() > this.boliviaToday().getTime()) {
      throw new BadRequestException('No se puede registrar asistencia de una fecha futura.');
    }
    const day = dateOnly.toISOString().slice(0, 10);
    const start = year.startDate.toISOString().slice(0, 10);
    const end = year.endDate.toISOString().slice(0, 10);
    if (day < start || day > end) {
      throw new BadRequestException(
        `La fecha ${day} está fuera de la gestión del curso (${start} al ${end}).`,
      );
    }
  }

  /**
   * Cada estudiante de la lista debe estar inscrito en el curso indicado, y la
   * asignación (si viene) debe ser de ese curso: evita marcar a alumnos de otros
   * cursos usando la carga horaria propia.
   */
  private async assertRosterBelongsToClassroom(bulkData: BulkAttendanceDto) {
    const ids = [...new Set(bulkData.records.map((r) => r.enrollmentId))];
    const inClassroom = await this.prisma.enrollment.count({
      where: { id: { in: ids }, classroomId: bulkData.classroomId },
    });
    if (inClassroom !== ids.length) {
      throw new BadRequestException('Hay estudiantes en la lista que no pertenecen a este curso.');
    }
    if (bulkData.teacherAssignmentId) {
      const assignment = await this.prisma.teacherAssignment.findFirst({
        where: { id: bulkData.teacherAssignmentId, classroomId: bulkData.classroomId },
        select: { id: true },
      });
      if (!assignment) {
        throw new BadRequestException('La materia indicada no corresponde a este curso.');
      }
    }
  }

  /**
   * Bloquea el registro en días de descanso pedagógico o suspensión de clases
   * (no hubo clases: no puede haber faltas ni atrasos).
   */
  private async ensureSchoolDay(dateOnly: Date, shift?: Shift | null) {
    const closure = (await this.seasons.forDay(dateOnly)).closure(shift);
    if (closure) {
      throw new BadRequestException(
        `No se registra asistencia: ${closure.name} (${closure.startDate}${
          closure.endDate ? ` al ${closure.endDate}` : ', hasta nuevo aviso'
        }).`,
      );
    }
  }

  // ==========================================
  // HELPER: REGLAS DE INSTITUCIÓN (DESDE SERVICIO CENTRAL)
  // ==========================================
  private async getInstitutionRules() {
    const institution = await this.institutionConfig.getOrNull();
    if (!institution) {
      throw new InternalServerErrorException(
        'Reglas de la institución no configuradas.',
      );
    }
    return institution;
  }

  // ==========================================
  // HELPER: VALIDAR SI HAY CLASES HOY
  // ==========================================
  private async ensureActiveTrimesterExists() {
    const activeTrimester = await this.prisma.trimester.findFirst({
      where: {
        isOpen: true,
        academicYear: { status: 'ACTIVE' },
      },
    });
    if (!activeTrimester) {
      throw new BadRequestException(
        'El sistema de asistencia está bloqueado. No hay ningún trimestre abierto actualmente.',
      );
    }
    return activeTrimester;
  }

  /**
   * Mientras una suplencia está vigente, la asistencia de esa materia la toma
   * el suplente: así no hay dos docentes registrando la misma clase.
   */
  private async assertNotCoveredBySubstitute(
    user: AuthenticatedUser,
    teacherAssignmentId: string | undefined,
    dateOnly: Date,
  ) {
    if (!teacherAssignmentId) return;
    const permissions = user.permissions || [];
    if (
      permissions.includes(SystemPermissions.MANAGE_ALL) ||
      permissions.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE)
    ) {
      return;
    }
    const covering = await this.prisma.teacherSubstitution.findFirst({
      where: {
        teacherAssignmentId,
        originalTeacherId: user.userId,
        status: SubstitutionStatus.ACTIVE,
        startDate: { lte: dateOnly },
        endDate: { gte: dateOnly },
      },
      select: { substituteTeacher: { select: { fullName: true } } },
    });
    if (covering) {
      throw new ForbiddenException(
        `Esta clase está a cargo de ${covering.substituteTeacher.fullName} por suplencia: la asistencia la registra el suplente.`,
      );
    }
  }

  // ==========================================
  // 🔥 HELPER: ABAC - VERIFICAR PROPIEDAD DEL CURSO (TITULAR O SUPLENTE ACTIVO)
  // ==========================================
  private async verifyTeacherClassroomAccess(
    user: AuthenticatedUser,
    classroomId: string,
    targetDateInput?: Date | string,
  ) {
    const permissions = user.permissions || [];

    // 🔥 Usando el Enum Oficial
    const isPowerUser =
      permissions.includes(SystemPermissions.MANAGE_ALL) ||
      permissions.includes(SystemPermissions.READ_ALL_ATTENDANCE) ||
      permissions.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE);

    if (isPowerUser) return;

    // 1. Docente Titular de alguna materia en este curso
    const isAssigned = await this.prisma.teacherAssignment.findFirst({
      where: { classroomId: classroomId, teacherId: user.userId },
    });

    if (isAssigned) return;

    // 2. Docente Suplente con Relevo Activo en la fecha objetivo
    const checkDate = targetDateInput
      ? this.getSafeLocalDate(targetDateInput)
      : this.getSafeLocalDate(new Date());

    const isSubstitute = await this.prisma.teacherSubstitution.findFirst({
      where: {
        substituteTeacherId: user.userId,
        status: SubstitutionStatus.ACTIVE,
        startDate: { lte: checkDate },
        endDate: { gte: checkDate },
        teacherAssignment: { classroomId: classroomId },
      },
    });

    if (!isSubstitute) {
      throw new ForbiddenException(
        'Privacidad: No tienes carga horaria asignada ni suplencia activa en este curso. Acceso denegado.',
      );
    }
  }

  // ==========================================
  // 👨‍🏫 RUTAS DEL DOCENTE (MAGIA DE BLOQUES)
  // ==========================================
  async getDailySchedule(date: string, user: AuthenticatedUser) {
    // "YYYY-MM-DD" se interpreta como UTC: con getDay() (hora local) un servidor en
    // UTC-4 devolvía el día anterior y mostraba el horario equivocado.
    const dayOfWeek = /^\d{4}-\d{2}-\d{2}/.test(date)
      ? new Date(`${date.slice(0, 10)}T00:00:00.000Z`).getUTCDay()
      : new Date(date).getDay();
    const dateOnly = this.getSafeLocalDate(date);

    const permissions = user.permissions || [];
    const isPowerUser =
      permissions.includes(SystemPermissions.MANAGE_ALL) ||
      permissions.includes(SystemPermissions.READ_ALL_ATTENDANCE) ||
      permissions.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE);

    // 🔄 Obtener asignaciones donde el usuario es titular o suplente activo hoy
    let substituteAssignmentIds: string[] = [];
    // Suplencias de las materias propias: el titular ve quién lo cubre.
    const coveringMine = isPowerUser
      ? []
      : await this.prisma.teacherSubstitution.findMany({
          where: {
            originalTeacherId: user.userId,
            status: SubstitutionStatus.ACTIVE,
            startDate: { lte: dateOnly },
            endDate: { gte: dateOnly },
          },
          select: { teacherAssignmentId: true, substituteTeacher: { select: { fullName: true } } },
        });
    if (!isPowerUser) {
      const activeSubs = await this.prisma.teacherSubstitution.findMany({
        where: {
          substituteTeacherId: user.userId,
          status: SubstitutionStatus.ACTIVE,
          startDate: { lte: dateOnly },
          endDate: { gte: dateOnly },
        },
        select: { teacherAssignmentId: true },
      });
      substituteAssignmentIds = activeSubs.map((s) => s.teacherAssignmentId);
    }

    const slots = await this.prisma.scheduleSlot.findMany({
      where: {
        dayOfWeek: dayOfWeek,
        academicYear: { status: 'ACTIVE' },
        ...(isPowerUser
          ? {}
          : {
              OR: [
                { teacherAssignment: { teacherId: user.userId } },
                { teacherAssignmentId: { in: substituteAssignmentIds } },
              ],
            }),
      },
      include: {
        classPeriod: true,
        classroom: true,
        teacherAssignment: { include: { subject: true, teacher: true } },
        physicalSpace: true,
      },
    });

    // 📅 Temporadas del día: descanso/suspensión (sin clases) y horario de invierno
    const day = await this.seasons.forDay(dateOnly);

    const groupedByAssignment: Record<string, any[]> = {};
    for (const slot of slots) {
      if (day.closure(slot.classPeriod.shift)) continue;
      const key = `${slot.teacherAssignmentId}_${slot.classroomId}`;
      if (!groupedByAssignment[key]) {
        groupedByAssignment[key] = [];
      }
      groupedByAssignment[key].push(slot);
    }

    // Orden real de los periodos lectivos: solo se agrupan periodos SEGUIDOS
    // (doble periodo). Dos periodos separados de la misma materia son bloques distintos.
    const teachingPeriods = await this.prisma.classPeriod.findMany({
      where: { isActive: true, isBreak: false },
      select: { id: true },
      orderBy: { order: 'asc' },
    });
    const periodIndex = new Map(teachingPeriods.map((cp, i) => [cp.id, i]));

    const blocks: any[] = [];
    for (const key in groupedByAssignment) {
      const assignmentSlots = groupedByAssignment[key];
      assignmentSlots.sort((a, b) =>
        a.classPeriod.startTime.localeCompare(b.classPeriod.startTime),
      );

      let currentBlock: any = null;
      let lastIndex: number | undefined;
      for (const slot of assignmentSlots) {
        const idx = periodIndex.get(slot.classPeriodId);
        const isConsecutive =
          lastIndex === undefined || idx === undefined || idx === lastIndex + 1;
        lastIndex = idx;
        if (currentBlock && !isConsecutive) {
          blocks.push(currentBlock);
          currentBlock = null;
        }

        // Horario de invierno: cada turno tiene sus propias horas mientras dure la temporada.
        const times = day.time(slot.classPeriod);
        const winter = times.seasonal ? day.winter(slot.classPeriod.shift) : null;
        const effectiveStartTime = times.startTime;
        const effectiveEndTime = times.endTime;

        const isSubstitutedSlot =
          slot.teacherAssignment.teacherId !== user.userId &&
          substituteAssignmentIds.includes(slot.teacherAssignmentId);

        if (!currentBlock) {
          currentBlock = {
            id: `block_${slot.id}`,
            classroomId: slot.classroomId,
            classroom: slot.classroom,
            subjectName: slot.teacherAssignment.subject.name,
            teacherName: slot.teacherAssignment.teacher.fullName,
            teacherAssignmentId: slot.teacherAssignmentId,
            startTime: effectiveStartTime,
            endTime: effectiveEndTime,
            originalStartTime: slot.classPeriod.startTime,
            originalEndTime: slot.classPeriod.endTime,
            isWinterSchedule: !!winter,
            season: winter,
            isSubstitution: isSubstitutedSlot,
            coveredBy:
              coveringMine.find((c) => c.teacherAssignmentId === slot.teacherAssignmentId)
                ?.substituteTeacher.fullName ?? null,
            classPeriodIds: [slot.classPeriodId],
            periodNames: [slot.classPeriod.name],
          };
        } else {
          currentBlock.endTime = effectiveEndTime;
          currentBlock.originalEndTime = slot.classPeriod.endTime;
          currentBlock.classPeriodIds.push(slot.classPeriodId);
          currentBlock.periodNames.push(slot.classPeriod.name);
        }
      }
      if (currentBlock) blocks.push(currentBlock);
    }

    blocks.sort((a, b) => a.startTime.localeCompare(b.startTime));
    return blocks;
  }

  async getClassroomAttendance(
    classroomId: string,
    classPeriodId: string,
    date: string,
    user: AuthenticatedUser,
  ) {
    await this.verifyTeacherClassroomAccess(user, classroomId, date);

    const dateOnly = this.getSafeLocalDate(date);

    const enrollments = await this.prisma.enrollment.findMany({
      where: { classroomId, status: 'INSCRITO' },
      include: { student: true },
      orderBy: [
        { student: { lastNamePaterno: 'asc' } },
        { student: { names: 'asc' } },
      ],
    });

    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        classPeriodId,
        date: dateOnly,
        enrollmentId: { in: enrollments.map((e) => e.id) },
      },
      include: {
        justificationRef: true,
      },
    });

    // 🏥 Buscar licencias médicas y justificaciones formales aprobadas vigentes para la fecha
    const activeJustifications =
      await this.prisma.attendanceJustification.findMany({
        where: {
          status: 'APPROVED',
          enrollment: { classroomId },
          startDate: { lte: dateOnly },
          endDate: { gte: dateOnly },
        },
      });

    const justificationMap = new Map(
      activeJustifications.map((j) => [j.enrollmentId, j]),
    );

    return enrollments.map((enrollment) => {
      const record = records.find((r) => r.enrollmentId === enrollment.id);
      const justification = justificationMap.get(enrollment.id);

      return {
        enrollmentId: enrollment.id,
        student: enrollment.student,
        record: record || null,
        activeJustification: justification
          ? {
              id: justification.id,
              reason: justification.reason,
              startDate: justification.startDate,
              endDate: justification.endDate,
              documentUrl: justification.documentUrl,
            }
          : null,
      };
    });
  }

  // ==========================================
  // 🔥 GUARDADO MASIVO (MÚLTIPLES PERIODOS A LA VEZ)
  // ==========================================
  async saveBulkAttendance(
    bulkData: BulkAttendanceDto,
    user: AuthenticatedUser,
  ) {
    await this.ensureActiveTrimesterExists();
    await this.verifyTeacherClassroomAccess(
      user,
      bulkData.classroomId,
      bulkData.date,
    );

    const dateOnly = this.getSafeLocalDate(bulkData.date);
    await this.assertNotCoveredBySubstitute(user, bulkData.teacherAssignmentId, dateOnly);
    const now = new Date();
    const classroomShift = await this.prisma.classroom.findUnique({
      where: { id: bulkData.classroomId },
      select: { shift: true, academicYear: { select: { startDate: true, endDate: true } } },
    });
    if (!classroomShift) {
      throw new NotFoundException('El curso indicado no existe.');
    }
    this.assertRecordableDate(dateOnly, classroomShift.academicYear);
    await this.assertRosterBelongsToClassroom(bulkData);
    await this.ensureSchoolDay(dateOnly, classroomShift.shift);

    // Obtenemos las reglas cacheadas
    const institution = await this.getInstitutionRules();

    const periodIds: string[] =
      bulkData.classPeriodIds ||
      (bulkData.classPeriodId ? [bulkData.classPeriodId] : []);

    // 🏥 Buscar licencias aprobadas vigentes para hoy para correlación automática
    const enrollmentIds = bulkData.records.map((r) => r.enrollmentId);
    const activeJustifications =
      await this.prisma.attendanceJustification.findMany({
        where: {
          status: 'APPROVED',
          enrollmentId: { in: enrollmentIds },
          startDate: { lte: dateOnly },
          endDate: { gte: dateOnly },
        },
      });

    const justificationMap = new Map(
      activeJustifications.map((j) => [j.enrollmentId, j]),
    );

    const upsertOperations: any[] = [];

    for (const record of bulkData.records) {
      const activeJustification = justificationMap.get(record.enrollmentId);

      // Si existe una licencia aprobada, se asigna forzosamente EXCUSED y se vincula justificationId
      const finalStatus = activeJustification
        ? AttendanceStatus.EXCUSED
        : record.status;
      const finalJustificationId = activeJustification
        ? activeJustification.id
        : record.justificationId || null;
      const finalJustificationText = activeJustification
        ? `Licencia aprobada: ${activeJustification.reason}`
        : null;

      for (const periodId of periodIds) {
        upsertOperations.push(
          this.prisma.attendanceRecord.upsert({
            where: {
              enrollmentId_classPeriodId_date: {
                enrollmentId: record.enrollmentId,
                classPeriodId: periodId,
                date: dateOnly,
              },
            },
            update: {
              status: finalStatus,
              method: AttendanceMethod.MANUAL,
              markedById: user.userId,
              teacherAssignmentId: bulkData.teacherAssignmentId || undefined,
              justificationId: finalJustificationId,
              justification: finalJustificationText,
              timestamp: now,
            },
            create: {
              enrollmentId: record.enrollmentId,
              classPeriodId: periodId,
              date: dateOnly,
              status: finalStatus,
              method: AttendanceMethod.MANUAL,
              markedById: user.userId,
              teacherAssignmentId: bulkData.teacherAssignmentId || null,
              justificationId: finalJustificationId,
              justification: finalJustificationText,
              timestamp: now,
            },
          }),
        );
      }
    }

    await this.prisma.$transaction(upsertOperations);

    // 🔥 Emitimos el evento en lugar de procesar síncronamente
    this.eventEmitter.emit('attendance.bulk.registered', {
      records: bulkData.records,
      institutionRules: institution,
      timestamp: now,
      teacherAssignmentId: bulkData.teacherAssignmentId,
      markedById: user.userId,
    });

    return {
      message: 'Asistencia guardada con éxito',
      count: bulkData.records.length,
    };
  }

  // ==========================================
  // REGISTRO QR
  // ==========================================
  async registerScan(dto: RegisterAttendanceDto, user: AuthenticatedUser) {
    await this.ensureActiveTrimesterExists();

    const institution = await this.getInstitutionRules();

    if (
      !institution.enableQrAttendance &&
      (!dto.method || dto.method === AttendanceMethod.QR)
    ) {
      throw new ForbiddenException(
        'El marcado de asistencia por código QR está deshabilitado.',
      );
    }

    const studentId = await this.identityService.validateQrToken(dto.qrToken);

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        status: 'INSCRITO',
        academicYear: { status: 'ACTIVE' },
      },
      include: { student: true },
    });

    if (!enrollment)
      throw new BadRequestException(
        'El estudiante no tiene una inscripción activa.',
      );

    await this.verifyTeacherClassroomAccess(user, enrollment.classroomId);
    await this.assertNotCoveredBySubstitute(
      user,
      dto.teacherAssignmentId,
      this.getSafeLocalDate(new Date()),
    );

    // Excepción: el estudiante escaneado no pertenece al curso del bloque activo
    if (dto.classroomId && dto.classroomId !== enrollment.classroomId) {
      const own = await this.prisma.classroom.findUnique({
        where: { id: enrollment.classroomId },
        select: { grade: true, section: true },
      });
      throw new BadRequestException(
        `${enrollment.student.names} ${enrollment.student.lastNamePaterno ?? ''} pertenece a otro curso${
          own ? ` (${own.grade} "${own.section}")` : ''
        }. No se registró su asistencia en esta clase.`.replace(/\s+/g, ' '),
      );
    }

    const periodIds: string[] =
      dto.classPeriodIds || (dto.classPeriodId ? [dto.classPeriodId] : []);
    const firstPeriod = await this.prisma.classPeriod.findUnique({
      where: { id: periodIds[0] },
    });

    if (!firstPeriod)
      throw new NotFoundException('Periodo de clase no encontrado.');

    // 📅 Sin clases en descanso/suspensión; en invierno el atraso se mide con la hora de la temporada
    const today = this.getSafeLocalDate(new Date());
    await this.ensureSchoolDay(today, firstPeriod.shift);
    const effectiveStartTime = (await this.seasons.forDay(today)).time(firstPeriod).startTime;

    const calculatedStatus = this.calculateAttendanceStatus(
      effectiveStartTime,
      institution.lateToleranceMinutes,
      institution.absentToleranceMinutes,
    );

    const now = new Date();
    const dateOnly = this.getSafeLocalDate(now);

    // 🏥 Comprobar si tiene justificación aprobada vigente
    const activeJustification =
      await this.prisma.attendanceJustification.findFirst({
        where: {
          enrollmentId: enrollment.id,
          status: 'APPROVED',
          startDate: { lte: dateOnly },
          endDate: { gte: dateOnly },
        },
      });

    const status = activeJustification
      ? AttendanceStatus.EXCUSED
      : calculatedStatus;
    const justificationId = activeJustification
      ? activeJustification.id
      : null;
    const justificationText = activeJustification
      ? `Licencia aprobada: ${activeJustification.reason}`
      : null;

    try {
      await this.prisma.$transaction(
        periodIds.map((pId) =>
          this.prisma.attendanceRecord.create({
            data: {
              enrollmentId: enrollment.id,
              classPeriodId: pId,
              date: dateOnly,
              status: status,
              method: dto.method || AttendanceMethod.QR,
              timestamp: now,
              markedById: user.userId,
              teacherAssignmentId: dto.teacherAssignmentId || null,
              justificationId: justificationId,
              justification: justificationText,
            },
          }),
        ),
      );

      // 🔥 Disparamos el evento para encolar la notificación Push
      this.eventEmitter.emit('attendance.qr.scanned', {
        enrollmentId: enrollment.id,
        status: status,
        timestamp: now,
        institutionRules: institution,
      });
    } catch (error: any) {
      if (error.code === 'P2002') {
        this.logger.warn(
          `Escaneo duplicado ignorado para ${enrollment.student.names}`,
        );
        const dup = this.buildScannerResponse(
          enrollment.student,
          status,
          'Ya Registrado en este Bloque',
        );
        return { ...dup, data: { ...dup.data, alreadyRegistered: true } };
      }
      throw error;
    }

    return this.buildScannerResponse(
      enrollment.student,
      status,
      'Asistencia Exitosa',
    );
  }

  // ==========================================
  // 🔥 MONITOR EN VIVO
  // ==========================================
  async getDailyMonitor(
    dto: { classroomId: string; classPeriodId: string; date?: string },
    user: AuthenticatedUser,
  ) {
    await this.verifyTeacherClassroomAccess(user, dto.classroomId);

    const dateOnly = dto.date
      ? this.getSafeLocalDate(dto.date)
      : this.getSafeLocalDate(new Date());

    const enrollments = await this.prisma.enrollment.findMany({
      where: { classroomId: dto.classroomId, status: 'INSCRITO' },
      include: { student: true },
    });

    if (enrollments.length === 0) {
      return {
        data: [],
        summary: { total: 0, present: 0, late: 0, absent: 0, pending: 0 },
        message: 'No hay alumnos inscritos en este curso.',
      };
    }

    const attendanceRecords = await this.prisma.attendanceRecord.findMany({
      where: {
        classPeriodId: dto.classPeriodId,
        date: dateOnly,
        enrollmentId: { in: enrollments.map((e) => e.id) },
      },
    });

    const monitorData = enrollments.map((enrollment) => {
      const record = attendanceRecords.find(
        (r) => r.enrollmentId === enrollment.id,
      );
      const firstName = enrollment.student.names.split(' ')[0];
      const lastName = enrollment.student.lastNamePaterno || '';

      return {
        enrollmentId: enrollment.id,
        studentId: enrollment.student.id,
        fullName:
          `${lastName} ${enrollment.student.lastNameMaterno || ''} ${firstName}`.trim(),
        status: record ? record.status : 'PENDING',
        method: record ? record.method : null,
        timestamp: record ? record.timestamp : null,
      };
    });

    monitorData.sort((a, b) => a.fullName.localeCompare(b.fullName));

    return {
      data: monitorData,
      summary: {
        total: monitorData.length,
        present: monitorData.filter(
          (m) => m.status === AttendanceStatus.PRESENT,
        ).length,
        late: monitorData.filter((m) => m.status === AttendanceStatus.LATE)
          .length,
        absent: monitorData.filter((m) => m.status === AttendanceStatus.ABSENT)
          .length,
        pending: monitorData.filter((m) => m.status === 'PENDING').length,
      },
    };
  }

  // ==========================================
  // 🛠️ EL PLAN B: MARCADO MANUAL
  // ==========================================
  async markManualAttendance(
    dto: ManualAttendanceDto,
    user: AuthenticatedUser,
  ) {
    await this.ensureActiveTrimesterExists();

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: dto.enrollmentId },
    });
    if (!enrollment) throw new NotFoundException('Inscripción no encontrada');

    await this.verifyTeacherClassroomAccess(user, enrollment.classroomId);

    const now = new Date();
    const dateOnly = this.getSafeLocalDate(now);
    await this.assertNotCoveredBySubstitute(user, dto.teacherAssignmentId, dateOnly);
    const manualClassroom = await this.prisma.classroom.findUnique({
      where: { id: enrollment.classroomId },
      select: { shift: true },
    });
    await this.ensureSchoolDay(dateOnly, manualClassroom?.shift);
    const institution = await this.getInstitutionRules();

    const periodIds: string[] =
      dto.classPeriodIds || (dto.classPeriodId ? [dto.classPeriodId] : []);

    // 🏥 Comprobar si existe licencia médica aprobada vigente
    const activeJustification =
      await this.prisma.attendanceJustification.findFirst({
        where: {
          enrollmentId: dto.enrollmentId,
          status: 'APPROVED',
          startDate: { lte: dateOnly },
          endDate: { gte: dateOnly },
        },
      });

    const finalStatus = activeJustification
      ? AttendanceStatus.EXCUSED
      : dto.status;
    const finalJustificationId = activeJustification
      ? activeJustification.id
      : dto.justificationId || null;
    const finalJustificationText = activeJustification
      ? `Licencia aprobada: ${activeJustification.reason}`
      : null;

    const upsertOperations = periodIds.map((pId) =>
      this.prisma.attendanceRecord.upsert({
        where: {
          enrollmentId_classPeriodId_date: {
            enrollmentId: dto.enrollmentId,
            classPeriodId: pId,
            date: dateOnly,
          },
        },
        update: {
          status: finalStatus,
          method: AttendanceMethod.MANUAL,
          markedById: user.userId,
          teacherAssignmentId: dto.teacherAssignmentId || undefined,
          justificationId: finalJustificationId,
          justification: finalJustificationText,
          timestamp: now,
        },
        create: {
          enrollmentId: dto.enrollmentId,
          classPeriodId: pId,
          date: dateOnly,
          status: finalStatus,
          method: AttendanceMethod.MANUAL,
          markedById: user.userId,
          teacherAssignmentId: dto.teacherAssignmentId || null,
          justificationId: finalJustificationId,
          justification: finalJustificationText,
          timestamp: now,
        },
      }),
    );

    const records = await this.prisma.$transaction(upsertOperations);

    // 🔥 Evento asíncrono
    this.eventEmitter.emit('attendance.manual.registered', {
      enrollmentId: dto.enrollmentId,
      status: dto.status,
      timestamp: now,
      institutionRules: institution,
    });

    return {
      data: records[0],
      message: `Asistencia marcada como ${dto.status} en el bloque`,
    };
  }

  // ==========================================
  // 🏥 MÓDULO DE LICENCIAS Y JUSTIFICACIONES
  // ==========================================
  // ==========================================
  // 🎒 RESUMEN DE ASISTENCIA PARA EL ESTUDIANTE (APP MÓVIL)
  // ==========================================
  async getMyAttendanceSummary(user: AuthenticatedUser, month?: string) {
    const student = await this.prisma.student.findFirst({
      where: { user: { id: user.userId } },
      select: { id: true },
    });
    if (!student) {
      throw new NotFoundException(
        'No se encontró un registro de estudiante vinculado a tu usuario.',
      );
    }

    return this.getAttendanceSummaryForStudent(student.id, month);
  }

  /**
   * Núcleo reutilizable: resumen mensual de asistencia de un estudiante.
   * El llamador es responsable de verificar que el solicitante puede verlo
   * (el propio estudiante o un tutor vinculado).
   */
  async getAttendanceSummaryForStudent(studentId: string, month?: string) {
    const student = { id: studentId };

    const activeYear = await this.prisma.academicYear.findFirst({
      where: { status: 'ACTIVE' },
      select: { id: true },
    });
    if (!activeYear) {
      throw new NotFoundException('No hay una gestión escolar activa en curso.');
    }

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId: student.id,
        academicYearId: activeYear.id,
        status: { in: ['INSCRITO', 'OBSERVADO'] },
      },
      select: { id: true },
    });
    if (!enrollment) {
      throw new NotFoundException(
        'El estudiante no tiene una inscripción activa en la gestión actual.',
      );
    }

    // Rango del mes solicitado (por defecto, el mes en curso en hora local)
    const today = this.getSafeLocalDate(new Date());
    const [year, monthIndex] = month
      ? [Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1]
      : [today.getUTCFullYear(), today.getUTCMonth()];
    const start = new Date(Date.UTC(year, monthIndex, 1));
    const end = new Date(Date.UTC(year, monthIndex + 1, 1));

    const records = await this.prisma.attendanceRecord.findMany({
      where: { enrollmentId: enrollment.id, date: { gte: start, lt: end } },
      select: {
        id: true,
        date: true,
        status: true,
        justification: true,
        classPeriod: { select: { name: true, order: true } },
      },
      orderBy: [{ date: 'desc' }, { timestamp: 'desc' }],
    });

    // Periodos (para el porcentaje de asistencia) y registros agrupados por día.
    const periodTotals = { present: 0, late: 0, absent: 0, excused: 0 };
    const byDay = new Map<string, { status: string; order: number }[]>();

    for (const record of records) {
      const day = record.date.toISOString().slice(0, 10);
      const list = byDay.get(day) ?? [];
      list.push({ status: record.status, order: record.classPeriod?.order ?? 0 });
      byDay.set(day, list);
      if (record.status === AttendanceStatus.PRESENT) periodTotals.present++;
      else if (record.status === AttendanceStatus.LATE) periodTotals.late++;
      else if (record.status === AttendanceStatus.ABSENT) periodTotals.absent++;
      else if (record.status === AttendanceStatus.EXCUSED) periodTotals.excused++;
    }

    // Los conteos que ve el tutor son por DÍA (regla única classifyDay).
    const dayCounts = tallyDays(
      Array.from(byDay.values()).map((recs) => classifyDay(recs)),
    );
    const totals = {
      present: dayCounts.PRESENT,
      late: dayCounts.LATE,
      absent: dayCounts.ABSENT, // falta del día: ausente en todos los periodos
      partial: dayCounts.PARTIAL + dayCounts.ESCAPE,
      excused: dayCounts.EXCUSED,
    };

    const totalPeriods =
      periodTotals.present +
      periodTotals.late +
      periodTotals.absent +
      periodTotals.excused;
    const attendedPeriods =
      periodTotals.present + periodTotals.late + periodTotals.excused;

    return {
      month: `${year}-${String(monthIndex + 1).padStart(2, '0')}`,
      totals: { ...totals, total: byDay.size },
      days: {
        recorded: byDay.size,
        // Días con alguna ausencia (completa o parcial)
        withAbsence: dayCounts.ABSENT + dayCounts.PARTIAL + dayCounts.ESCAPE,
        withLate: dayCounts.LATE,
        fullAbsence: dayCounts.ABSENT,
        partialAbsence: dayCounts.PARTIAL + dayCounts.ESCAPE,
      },
      attendanceRate:
        totalPeriods > 0
          ? Math.round((attendedPeriods / totalPeriods) * 1000) / 10
          : null,
      recentIncidents: records
        .filter((r) => r.status !== AttendanceStatus.PRESENT)
        .slice(0, 10)
        .map((r) => ({
          id: r.id,
          date: r.date.toISOString().slice(0, 10),
          status: r.status,
          periodName: r.classPeriod?.name ?? null,
          justification: r.justification ?? null,
        })),
    };
  }

  // ==========================================
  // 📝 SOLICITUDES DE JUSTIFICACIÓN (TUTOR - APP MÓVIL)
  // ==========================================
  /** Crea una solicitud PENDING; no modifica registros hasta que sea aprobada. */
  async createGuardianJustificationRequest(
    studentId: string,
    dto: { startDate: string; endDate: string; reason: string },
  ) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        studentId,
        academicYear: { status: 'ACTIVE' },
        status: { in: ['INSCRITO', 'OBSERVADO'] },
      },
      select: {
        id: true,
        student: { select: { names: true, lastNamePaterno: true } },
        classroom: { select: { grade: true, section: true, level: true, shift: true } },
      },
    });
    if (!enrollment) {
      throw new NotFoundException(
        'El estudiante no tiene una inscripción activa en la gestión actual.',
      );
    }

    const startDate = this.parseCalendarDate(dto.startDate);
    const endDate = this.parseCalendarDate(dto.endDate);
    if (startDate > endDate) {
      throw new BadRequestException(
        'La fecha de inicio no puede ser posterior a la fecha final.',
      );
    }

    // Reglamento art. 26.III: el motivo se informa dentro de los 5 días hábiles
    // posteriores a la falta. Las licencias anticipadas (fechas futuras) valen.
    const window = await this.seasons.justificationWindow(
      enrollment.classroom?.shift,
    );
    if (toIso(startDate) < window.earliestDate) {
      throw new BadRequestException(
        `El plazo para justificar vence a los ${window.workingDays} días hábiles de la falta. ` +
          `Hoy solo se pueden justificar inasistencias desde el ${this.formatEsDate(window.earliestDate)}; ` +
          'para faltas anteriores acude a Regencia.',
      );
    }

    const created = await this.prisma.attendanceJustification.create({
      data: {
        enrollmentId: enrollment.id,
        startDate,
        endDate,
        reason: dto.reason,
        status: 'PENDING',
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        reason: true,
        status: true,
        createdAt: true,
      },
    });

    // Aviso a quien revisa justificaciones (bandeja del web).
    const c = enrollment.classroom;
    this.eventEmitter.emit('attendance.justification.created', {
      studentName: `${enrollment.student.names} ${enrollment.student.lastNamePaterno || ''}`.trim(),
      courseName: c ? `${c.grade} "${c.section}" ${c.level}` : undefined,
      fromGuardian: true,
    });

    return created;
  }

  /** Justificaciones del estudiante en la gestión activa (más recientes primero). */
  async getJustificationsForStudent(studentId: string) {
    return this.prisma.attendanceJustification.findMany({
      where: {
        enrollment: { studentId, academicYear: { status: 'ACTIVE' } },
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        reason: true,
        status: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  /** Solicitudes pendientes de revisión (personal con gestión de asistencia). */
  async getPendingJustifications(user: AuthenticatedUser) {
    this.assertCanManageAttendance(user);
    return this.prisma.attendanceJustification.findMany({
      where: { status: 'PENDING' },
      include: {
        enrollment: {
          select: {
            id: true,
            student: {
              select: {
                id: true,
                names: true,
                lastNamePaterno: true,
                lastNameMaterno: true,
              },
            },
            classroom: { select: { grade: true, section: true, level: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
  }

  /** Aprueba o rechaza una solicitud; al aprobar marca el rango como EXCUSED. */
  async reviewJustification(
    id: string,
    approve: boolean,
    user: AuthenticatedUser,
  ) {
    this.assertCanManageAttendance(user);

    const justification = await this.prisma.attendanceJustification.findUnique({
      where: { id },
    });
    if (!justification) {
      throw new NotFoundException('La solicitud de justificación no existe.');
    }
    if (justification.status !== 'PENDING') {
      throw new BadRequestException('Esta solicitud ya fue resuelta.');
    }

    const updated = await this.prisma.attendanceJustification.update({
      where: { id },
      data: {
        status: approve ? 'APPROVED' : 'REJECTED',
        approvedById: user.userId,
      },
    });

    let updatedRecordsCount = 0;
    if (approve) {
      const result = await this.prisma.attendanceRecord.updateMany({
        where: {
          enrollmentId: justification.enrollmentId,
          status: { in: [AttendanceStatus.ABSENT, AttendanceStatus.LATE] },
          date: { gte: justification.startDate, lte: justification.endDate },
        },
        data: {
          status: AttendanceStatus.EXCUSED,
          justification: `Licencia: ${justification.reason}`,
          markedById: user.userId,
          method: AttendanceMethod.MANUAL,
          updatedAt: new Date(),
        },
      });
      updatedRecordsCount = result.count;
    }

    // Aviso push al tutor (asíncrono: un fallo de FCM no afecta la revisión).
    this.eventEmitter.emit('attendance.justification.reviewed', {
      enrollmentId: justification.enrollmentId,
      justificationId: id,
      approved: approve,
      startDate: justification.startDate,
      endDate: justification.endDate,
    });

    return { data: updated, updatedRecordsCount };
  }

  private assertCanManageAttendance(user: AuthenticatedUser) {
    const allowed =
      user.permissions?.includes(SystemPermissions.MANAGE_ALL) ||
      user.permissions?.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE);
    if (!allowed) {
      throw new ForbiddenException(
        'No tienes permisos suficientes para gestionar justificaciones.',
      );
    }
  }

  async getStudentAttendanceHistory(
    enrollmentId: string,
    _user: AuthenticatedUser,
  ) {
    return this.prisma.attendanceRecord.findMany({
      where: {
        enrollmentId,
        status: { in: [AttendanceStatus.ABSENT, AttendanceStatus.LATE] },
      },
      include: { classPeriod: { select: { name: true, startTime: true } } },
      orderBy: { date: 'desc' },
    });
  }

  async justifyAttendance(
    recordId: string,
    justification: string,
    user: AuthenticatedUser,
  ) {
    const record = await this.prisma.attendanceRecord.findUnique({
      where: { id: recordId },
    });
    if (!record)
      throw new NotFoundException('El registro de asistencia no existe.');

    // Validar permisos usando el Enum Oficial
    const isPowerUser =
      user.permissions?.includes(SystemPermissions.MANAGE_ALL) ||
      user.permissions?.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE);

    if (!isPowerUser) {
      throw new ForbiddenException(
        'No tienes permisos suficientes para justificar faltas.',
      );
    }

    // El personal puede justificar fuera de plazo, pero queda registrado.
    const outOfTime = await this.isOutOfJustificationTime(record.date, record.enrollmentId);

    const updated = await this.prisma.attendanceRecord.update({
      where: { id: recordId },
      data: {
        status: AttendanceStatus.EXCUSED,
        justification: outOfTime ? `${justification} ${OUT_OF_TIME_TAG}` : justification,
        markedById: user.userId,
        method: AttendanceMethod.MANUAL,
        updatedAt: new Date(),
      },
    });
    return { ...updated, outOfTime };
  }

  /** Ventana vigente de justificación (para avisos en la web y la app). */
  async getJustificationWindow(shift?: Shift | null) {
    return this.seasons.justificationWindow(shift ?? null);
  }

  /** Ventana de justificación para el turno del estudiante (app del tutor). */
  async getJustificationWindowForStudent(studentId: string) {
    const enrollment = await this.prisma.enrollment.findFirst({
      where: { studentId, academicYear: { status: 'ACTIVE' } },
      select: { classroom: { select: { shift: true } } },
    });
    return this.seasons.justificationWindow(enrollment?.classroom?.shift ?? null);
  }

  private async isOutOfJustificationTime(date: Date, enrollmentId: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      select: { classroom: { select: { shift: true } } },
    });
    const window = await this.seasons.justificationWindow(
      enrollment?.classroom?.shift ?? null,
    );
    return toIso(date) < window.earliestDate;
  }

  /** "2026-07-03" → "3/7/2026" */
  private formatEsDate(iso: string) {
    const [y, m, d] = iso.split('-').map(Number);
    return `${d}/${m}/${y}`;
  }

  async createJustificationRange(
    dto: CreateJustificationRangeDto,
    user: AuthenticatedUser,
  ) {
    const isPowerUser =
      user.permissions?.includes(SystemPermissions.MANAGE_ALL) ||
      user.permissions?.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE);

    if (!isPowerUser) {
      throw new ForbiddenException(
        'No tienes permisos suficientes para registrar licencias/justificaciones.',
      );
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: dto.enrollmentId },
      include: { student: true, academicYear: true },
    });

    if (!enrollment) {
      throw new NotFoundException('Inscripción de estudiante no encontrada.');
    }

    const startDate = this.parseCalendarDate(dto.startDate);
    const endDate = this.parseCalendarDate(dto.endDate);

    if (startDate > endDate) {
      throw new BadRequestException(
        'La fecha de inicio no puede ser posterior a la fecha final.',
      );
    }

    // La licencia cubre días de la gestión de esa inscripción (no de otro año).
    const year = enrollment.academicYear;
    if (year.status === 'CLOSED') {
      throw new BadRequestException(
        `La gestión ${year.year} está cerrada: no se registran licencias.`,
      );
    }
    const yearStart = toIso(year.startDate);
    const yearEnd = toIso(year.endDate);
    if (toIso(startDate) < yearStart || toIso(endDate) > yearEnd) {
      throw new BadRequestException(
        `Las fechas deben estar dentro de la gestión ${year.year} (${this.formatEsDate(yearStart)} al ${this.formatEsDate(yearEnd)}).`,
      );
    }

    // Dos licencias del mismo estudiante no se pisan: se edita o se anula la existente.
    const overlapping = await this.prisma.attendanceJustification.findFirst({
      where: {
        enrollmentId: dto.enrollmentId,
        status: { in: ['APPROVED', 'PENDING'] },
        startDate: { lte: endDate },
        endDate: { gte: startDate },
      },
      select: { startDate: true, endDate: true },
    });
    if (overlapping) {
      throw new ConflictException(
        `Ya hay una licencia del ${this.formatEsDate(toIso(overlapping.startDate))} al ${this.formatEsDate(toIso(overlapping.endDate))} que se cruza con estas fechas.`,
      );
    }

    const outOfTime = await this.isOutOfJustificationTime(startDate, dto.enrollmentId);
    const reasonText = outOfTime ? `${dto.reason} ${OUT_OF_TIME_TAG}` : dto.reason;

    // 1. Crear el registro maestro de justificación
    const justification = await this.prisma.attendanceJustification.create({
      data: {
        enrollmentId: dto.enrollmentId,
        startDate: startDate,
        endDate: endDate,
        reason: reasonText,
        documentUrl: dto.documentUrl,
        status: 'APPROVED',
        approvedById: user.userId,
      },
    });

    // 2. Actualizar en lote todos los AttendanceRecords existentes en ese rango a EXCUSED
    const updateResult = await this.prisma.attendanceRecord.updateMany({
      where: {
        enrollmentId: dto.enrollmentId,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      data: {
        status: AttendanceStatus.EXCUSED,
        justification: `Licencia: ${reasonText}`,
        markedById: user.userId,
        method: AttendanceMethod.MANUAL,
        updatedAt: new Date(),
      },
    });

    this.eventEmitter.emit('attendance.justification.created', {
      studentName: `${enrollment.student.names} ${enrollment.student.lastNamePaterno || ''}`.trim(),
    });

    return {
      message: outOfTime
        ? 'Licencia registrada fuera del plazo de 5 días hábiles.'
        : 'Licencia registrada exitosamente.',
      data: justification,
      updatedRecordsCount: updateResult.count,
      outOfTime,
    };
  }

  async getStudentJustifications(
    enrollmentId: string,
    _user: AuthenticatedUser,
  ) {
    return this.prisma.attendanceJustification.findMany({
      where: { enrollmentId },
      include: {
        approvedBy: {
          select: {
            id: true,
            fullName: true,
            role: { select: { name: true } },
          },
        },
      },
      orderBy: { startDate: 'desc' },
    });
  }

  // ==========================================
  // 🗓️ GESTIÓN DE FERIADOS Y DÍAS NO LECTIVOS
  // ==========================================
  async createHoliday(dto: CreateHolidayDto, user: AuthenticatedUser) {
    const isPowerUser =
      user.permissions?.includes(SystemPermissions.MANAGE_ALL) ||
      user.permissions?.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE);

    if (!isPowerUser) {
      throw new ForbiddenException(
        'No tienes permisos suficientes para registrar feriados o asuetos escolares.',
      );
    }

    const dateOnly = this.getSafeLocalDate(dto.date);

    // Un feriado de una gestión debe caer dentro de ese año.
    if (dto.academicYearId) {
      const year = await this.prisma.academicYear.findUnique({
        where: { id: dto.academicYearId },
        select: { year: true },
      });
      if (!year) throw new NotFoundException('La gestión indicada no existe.');
      if (dateOnly.getUTCFullYear() !== year.year) {
        throw new BadRequestException(
          `La fecha del feriado debe estar dentro de la gestión ${year.year}.`,
        );
      }
    }

    const duplicated = await this.prisma.holiday.findFirst({
      where: { date: dateOnly, academicYearId: dto.academicYearId ?? null },
    });
    if (duplicated) {
      throw new ConflictException(
        `Ya existe un feriado registrado para esa fecha: ${duplicated.name}.`,
      );
    }

    return this.prisma.holiday.create({
      data: {
        name: dto.name,
        date: dateOnly,
        academicYearId: dto.academicYearId,
        isRecurring: dto.isRecurring ?? false,
      },
    });
  }

  async deleteHoliday(id: string, user: AuthenticatedUser) {
    const isPowerUser =
      user.permissions?.includes(SystemPermissions.MANAGE_ALL) ||
      user.permissions?.includes(SystemPermissions.MANAGE_ALL_ATTENDANCE);
    if (!isPowerUser) {
      throw new ForbiddenException('No tienes permisos para eliminar feriados.');
    }
    const holiday = await this.prisma.holiday.findUnique({ where: { id } });
    if (!holiday) throw new NotFoundException('Feriado no encontrado.');
    await this.prisma.holiday.delete({ where: { id } });
    return { message: 'Feriado eliminado' };
  }

  async getHolidays(academicYearId?: string) {
    return this.prisma.holiday.findMany({
      where: academicYearId ? { academicYearId } : {},
      orderBy: { date: 'asc' },
    });
  }

  // ==========================================
  // FUNCIONES PRIVADAS DE CÁLCULO
  // ==========================================
  private calculateAttendanceStatus(
    startTimeStr: string,
    lateTol: number,
    absentTol: number,
  ): AttendanceStatus {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    const [startH, startM] = startTimeStr.split(':').map(Number);
    const startTotalMinutes = startH * 60 + startM;
    const diffMinutes = currentMinutes - startTotalMinutes;

    if (diffMinutes > absentTol) return AttendanceStatus.ABSENT;
    if (diffMinutes > lateTol) return AttendanceStatus.LATE;
    return AttendanceStatus.PRESENT;
  }

  private buildScannerResponse(
    student: any,
    status: AttendanceStatus,
    message: string,
  ) {
    const firstName = student.names.split(' ')[0];
    const lastName = student.lastNamePaterno || '';
    return {
      success: true,
      message,
      data: {
        studentName: `${firstName} ${lastName}`.trim(),
        status,
        timestamp: new Date().toISOString(),
      },
    };
  }
}
