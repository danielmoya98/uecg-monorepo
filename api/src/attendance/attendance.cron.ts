import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { InstitutionConfigService } from '../institutions/institution-config.service';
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
    private institutionConfig: InstitutionConfigService,
    private eventEmitter: EventEmitter2,
  ) {}

  @Cron('0 14 * * 1-5')
  async handleMorningClosing() {
    await this.processAttendanceClosing(Shift.MANANA);
  }

  @Cron('0 20 * * 1-5')
  async handleAfternoonClosing() {
    await this.processAttendanceClosing(Shift.TARDE);
  }

  /**
   * ⏰ Cron Vigilante: Monitorea cada 15 minutos en horario escolar (Lunes a Viernes 08:00 - 18:00)
   * Detecta periodos de clase que concluyeron hace más de 15 minutos sin registro de asistencia.
   * Aplica desplazamiento dinámico si el Horario de Invierno está activo.
   */
  @Cron('*/15 8-18 * * 1-5')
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

    // Reglas institucionales (para Horario de Invierno)
    const institution = await this.institutionConfig.getOrNull();
    const isWinter = institution?.winterScheduleEnabled ?? false;
    const delayMins = institution?.winterScheduleDelayMinutes ?? 30;

    // 3. Buscar todas las clases agendadas para el día de hoy
    const scheduledSlots = await this.prisma.scheduleSlot.findMany({
      where: {
        dayOfWeek: dayOfWeek,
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

    for (const slot of scheduledSlots) {
      if (slot.classPeriod.isBreak) continue;

      const isMorning = slot.classPeriod.shift === Shift.MANANA;
      const effectiveEndTime =
        isWinter && isMorning
          ? this.shiftTimeString(slot.classPeriod.endTime, delayMins)
          : slot.classPeriod.endTime;

      const [endH, endM] = effectiveEndTime.split(':').map(Number);
      const slotEndTotalMins = endH * 60 + endM;

      // Umbral: Debe haber finalizado hace más de 15 minutos
      const gracePeriodMinutes = 15;
      if (currentTotalMins < slotEndTotalMins + gracePeriodMinutes) {
        continue;
      }

      // 4. Verificar si ya existe asistencia registrada para este curso y periodo hoy
      const existingAttendance = await this.prisma.attendanceRecord.findFirst({
        where: {
          classPeriodId: slot.classPeriodId,
          date: dateOnly,
          enrollment: { classroomId: slot.classroomId },
        },
      });

      if (!existingAttendance) {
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
          `[CRON ALERTA ASISTENCIA] Periodo sin registrar: ${slot.classroom.grade} ${slot.classroom.section} - ` +
            `${slot.teacherAssignment.subject.name} (${slot.classPeriod.name} concluido a las ${effectiveEndTime}). ` +
            `Responsable: ${responsibleTeacher.fullName} ${activeSub ? '(SUPLENTE)' : '(TITULAR)'}`,
        );

        this.eventEmitter.emit('attendance.period.unregistered', {
          classroomId: slot.classroomId,
          classroomName: `${slot.classroom.grade} ${slot.classroom.section}`,
          classPeriodId: slot.classPeriodId,
          periodName: slot.classPeriod.name,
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

  private shiftTimeString(timeStr: string, minutesToAdd: number): string {
    const [hours, minutes] = timeStr.split(':').map(Number);
    const totalMinutes = hours * 60 + minutes + minutesToAdd;
    const newHours = Math.floor(totalMinutes / 60) % 24;
    const newMins = totalMinutes % 60;
    return `${String(newHours).padStart(2, '0')}:${String(newMins).padStart(2, '0')}`;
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
