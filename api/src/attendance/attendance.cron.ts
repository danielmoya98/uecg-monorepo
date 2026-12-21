import { Inject, Injectable, Logger } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import type { Cache } from 'cache-manager';
import { Cron } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { ATTENDANCE_GRACE_MINUTES, TAKEN_BY_TEACHER, blockPeriodName, groupBlocks } from './class-blocks';
import { CalendarSeasonsService } from '../calendar-seasons/calendar-seasons.service';
import {
  AttendanceStatus,
  AttendanceMethod,
  Shift,
  SubstitutionStatus,
} from '../../prisma/generated/client';

@Injectable()
export class AttendanceCronService {
  private readonly logger = new Logger(AttendanceCronService.name);

  constructor(
    private prisma: PrismaService,
    private seasons: CalendarSeasonsService,
    private eventEmitter: EventEmitter2,
    @Inject(CACHE_MANAGER) private cache: Cache,
  ) {}

  /** Un aviso por clase y día: sin esto el docente recibía el mismo push cada 15 min. */
  private static readonly ALERT_TTL_MS = 24 * 60 * 60 * 1000;

  private async firstAlertToday(key: string): Promise<boolean> {
    try {
      if (await this.cache.get(key)) return false;
      await this.cache.set(key, 1, AttendanceCronService.ALERT_TTL_MS);
    } catch (error) {
      // Sin Redis preferimos avisar de más a no avisar.
      this.logger.warn(`No se pudo consultar el registro de avisos: ${String(error)}`);
    }
    return true;
  }

  @Cron('0 14 * * 1-5')
  async handleMorningClosing() {
    await this.processAttendanceClosing(Shift.MANANA);
  }

  @Cron('0 20 * * 1-5')
  async handleAfternoonClosing() {
    await this.processAttendanceClosing(Shift.TARDE);
  }

  /**
   * ⏰ Cron Vigilante: Monitorea cada 15 minutos en horario escolar (Lunes a Viernes 07:00 - 20:45,
   * para cubrir los periodos finales del turno tarde).
   * Detecta clases que concluyeron hace más de 15 minutos sin registro de asistencia. Los periodos
   * seguidos de la misma materia son una sola clase: se avisa una vez, cuando termina el último.
   * Usa las horas del horario de invierno cuando hay una temporada vigente.
   */
  @Cron('*/15 7-20 * * 1-5')
  async monitorUnregisteredClassPeriods() {
    // 1. Validar trimestre activo
    const activeTrimester = await this.prisma.trimester.findFirst({
      where: {
        isOpen: true,
        academicYear: { status: 'ACTIVE' },
      },
    });

    if (!activeTrimester) return;

    const dateOnly = this.getSafeBoliviaDate(new Date());

    // 2. Validar si hoy es feriado
    const holiday = await this.prisma.holiday.findFirst({
      where: {
        date: dateOnly,
        OR: [
          { academicYearId: activeTrimester.academicYearId },
          { academicYearId: null },
        ],
      },
    });

    if (holiday) return;

    // Descanso pedagógico o suspensión general: nadie debe tomar asistencia.
    const day = await this.seasons.forDay(dateOnly);
    if (day.closure()) return;

    const now = new Date();
    // Obtener hora y minuto actual en zona horaria America/La_Paz (UTC-4)
    const timeFormatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'America/La_Paz',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const currentTimeStr = timeFormatter.format(now);
    const [currentH, currentM] = currentTimeStr.split(':').map(Number);
    const currentTotalMins = currentH * 60 + currentM;

    // Obtener día de la semana (0=Dom, 1=Lun, ..., 5=Vie)
    const dayOfWeek = now.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) return;

    // 3. Buscar todas las clases agendadas para el día de hoy
    const scheduledSlots = await this.prisma.scheduleSlot.findMany({
      where: {
        dayOfWeek: dayOfWeek,
        classPeriod: { isBreak: false, isActive: true },
        // Solo el horario de la gestión del trimestre abierto (no el de gestiones cerradas).
        academicYearId: activeTrimester.academicYearId,
      },
      include: {
        classPeriod: true,
        classroom: true,
        teacherAssignment: {
          include: {
            teacher: true,
            subject: true,
          },
        },
      },
    });

    const periods = await this.prisma.classPeriod.findMany({
      where: { isBreak: false, isActive: true },
      select: { id: true, shift: true },
      orderBy: { order: 'asc' },
    });

    for (const block of groupBlocks(scheduledSlots, periods)) {
      const [slot] = block;
      const periodName = blockPeriodName(block);
      if (day.closure(slot.classPeriod.shift)) continue;
      const effectiveEndTime = day.time(block[block.length - 1].classPeriod).endTime;

      const [endH, endM] = effectiveEndTime.split(':').map(Number);
      const slotEndTotalMins = endH * 60 + endM;

      // Umbral: Debe haber finalizado hace más de 15 minutos
      if (currentTotalMins < slotEndTotalMins + ATTENDANCE_GRACE_MINUTES) {
        continue;
      }

      // 4. Verificar si ya existe asistencia registrada hoy en algún periodo de la clase
      const existingAttendance = await this.prisma.attendanceRecord.findFirst({
        where: {
          classPeriodId: { in: block.map((s) => s.classPeriodId) },
          date: dateOnly,
          ...TAKEN_BY_TEACHER,
          enrollment: { classroomId: slot.classroomId },
        },
      });

      const alertKey = `attendance:unregistered-alert:${dateOnly.toISOString().slice(0, 10)}:${slot.classroomId}:${slot.classPeriodId}`;
      if (!existingAttendance && (await this.firstAlertToday(alertKey))) {
        // Buscar si existe un suplente activo hoy para esta materia
        const activeSub = await this.prisma.teacherSubstitution.findFirst({
          where: {
            teacherAssignmentId: slot.teacherAssignmentId,
            status: SubstitutionStatus.ACTIVE,
            startDate: { lte: dateOnly },
            endDate: { gte: dateOnly },
          },
          include: {
            substituteTeacher: true,
          },
        });

        const responsibleTeacher = activeSub
          ? activeSub.substituteTeacher
          : slot.teacherAssignment.teacher;

        this.logger.warn(
          `[CRON ALERTA ASISTENCIA] Clase sin registrar: ${slot.classroom.grade} ${slot.classroom.section} - ` +
            `${slot.teacherAssignment.subject.name} (${periodName} concluido a las ${effectiveEndTime}). ` +
            `Responsable: ${responsibleTeacher.fullName} ${activeSub ? '(SUPLENTE)' : '(TITULAR)'}`,
        );

        this.eventEmitter.emit('attendance.period.unregistered', {
          classroomId: slot.classroomId,
          classroomName: `${slot.classroom.grade} ${slot.classroom.section}`,
          classPeriodId: slot.classPeriodId,
          periodName,
          subjectName: slot.teacherAssignment.subject.name,
          effectiveEndTime,
          responsibleTeacherId: responsibleTeacher.id,
          responsibleTeacherName: responsibleTeacher.fullName,
          responsibleTeacherEmail: responsibleTeacher.email,
          isSubstitution: !!activeSub,
          date: dateOnly,
          timestamp: now,
        });
      }
    }
  }

  /**
   * Obtiene la fecha exacta a las 00:00:00Z en zona horaria America/La_Paz (UTC-4)
   */
  private getSafeBoliviaDate(dateInput: Date = new Date()): Date {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/La_Paz',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const formatted = formatter.format(dateInput); // YYYY-MM-DD
    return new Date(`${formatted}T00:00:00.000Z`);
  }

  private async processAttendanceClosing(shift: Shift) {
    // 🔥 1. SALVAVIDAS: Verificar si hay un trimestre abierto hoy
    const activeTrimester = await this.prisma.trimester.findFirst({
      where: {
        isOpen: true,
        academicYear: { status: 'ACTIVE' },
      },
    });

    if (!activeTrimester) {
      this.logger.log(
        `[CRON ${shift}] Cancelado. No hay trimestres abiertos (Posibles vacaciones).`,
      );
      return; // Cortamos la ejecución, salvando miles de registros falsos.
    }

    const dateOnly = this.getSafeBoliviaDate(new Date());

    // 🔥 2. SALVAVIDAS: Verificar si hoy es feriado o día no lectivo
    const holiday = await this.prisma.holiday.findFirst({
      where: {
        date: dateOnly,
        OR: [
          { academicYearId: activeTrimester.academicYearId },
          { academicYearId: null },
        ],
      },
    });

    if (holiday) {
      this.logger.log(
        `[CRON ${shift}] Cancelado. Hoy es feriado o asueto escolar: ${holiday.name}.`,
      );
      return;
    }

    // 🔥 3. SALVAVIDAS: descanso pedagógico o suspensión de clases (no se marcan faltas)
    const closure = (await this.seasons.forDay(dateOnly)).closure(shift);
    if (closure) {
      this.logger.log(`[CRON ${shift}] Cancelado. ${closure.name}.`);
      return;
    }

    try {
      const activeEnrollments = await this.prisma.enrollment.findMany({
        where: {
          status: 'INSCRITO',
          academicYear: { status: 'ACTIVE' },
          classroom: { shift: shift },
        },
        select: { id: true },
      });

      if (activeEnrollments.length === 0) return;

      const firstPeriod = await this.prisma.classPeriod.findFirst({
        where: { shift: shift, isBreak: false },
        orderBy: { order: 'asc' },
      });

      if (!firstPeriod) return;

      const existingRecords = await this.prisma.attendanceRecord.findMany({
        where: { date: dateOnly, classPeriodId: firstPeriod.id },
        select: { enrollmentId: true },
      });

      const presentEnrollmentIds = new Set(
        existingRecords.map((r) => r.enrollmentId),
      );
      const absentEnrollments = activeEnrollments.filter(
        (e) => !presentEnrollmentIds.has(e.id),
      );

      if (absentEnrollments.length === 0) return;

      // 🔥 SALVAVIDAS: si NADIE del turno tiene registro, no hubo toma de asistencia
      // (día sin clases no cargado en el calendario, portería sin usar, corte de luz...).
      // Marcar ausente a todo el turno llenaría el panel y los boletines de faltas falsas.
      if (absentEnrollments.length === activeEnrollments.length) {
        this.logger.warn(
          `[CRON ${shift}] Sin faltas automáticas: ningún estudiante del turno tiene registro hoy en ${firstPeriod.name}.`,
        );
        return;
      }

      // 🔥 3. Buscar licencias/justificaciones aprobadas vigentes para hoy
      const activeJustifications =
        await this.prisma.attendanceJustification.findMany({
          where: {
            status: 'APPROVED',
            enrollmentId: { in: absentEnrollments.map((e) => e.id) },
            startDate: { lte: dateOnly },
            endDate: { gte: dateOnly },
          },
          select: { enrollmentId: true, reason: true },
        });

      const justifiedMap = new Map(
        activeJustifications.map((j) => [j.enrollmentId, j.reason]),
      );

      const missingRecordsData = absentEnrollments.map((enrollment) => {
        const justificationReason = justifiedMap.get(enrollment.id);
        const isJustified = !!justificationReason;

        return {
          enrollmentId: enrollment.id,
          classPeriodId: firstPeriod.id,
          date: dateOnly,
          status: isJustified
            ? AttendanceStatus.EXCUSED
            : AttendanceStatus.ABSENT,
          method: AttendanceMethod.SYSTEM_AUTO,
          justification: isJustified
            ? `Licencia aprobada: ${justificationReason}`
            : null,
          timestamp: new Date(),
          markedById: null,
        };
      });

      const result = await this.prisma.attendanceRecord.createMany({
        data: missingRecordsData,
        skipDuplicates: true,
      });

      this.logger.log(
        `Cierre completado (${shift}): ${result.count} registros automáticos procesados.`,
      );
    } catch (error) {
      this.logger.error(
        `Error durante el cierre de asistencia (${shift})`,
        error,
      );
    }
  }
}
