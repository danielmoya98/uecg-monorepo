import { classifyDay, tallyDays } from '../attendance/day-status';
import { Injectable, Logger, Inject, Optional } from '@nestjs/common';

import { CACHE_MANAGER } from '@nestjs/cache-manager';

import type { Cache } from 'cache-manager';

import { OnEvent } from '@nestjs/event-emitter';

import { PrismaService } from '../prisma/prisma.service';
import { InstitutionConfigService } from '../institutions/institution-config.service';
import { FirebaseService } from '../firebase/firebase.service';

@Injectable()
export class DashboardService {
  private readonly logger = new Logger(DashboardService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly institutionConfig: InstitutionConfigService,
    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
    @Optional() private readonly firebase?: FirebaseService,
  ) {}

  // ======================================================
  // CACHE HELPERS
  // ======================================================

  private getRootCacheKey() {
    return 'dashboard:root';
  }

  private getGlobalCacheKey() {
    return 'dashboard:global';
  }

  private getTeacherCacheKey(userId: string) {
    return `dashboard:teacher:${userId}`;
  }

  // ======================================================
  // INVALIDATE CACHE
  // ======================================================

  async invalidateDashboardCaches() {
    await this.cacheManager.del(this.getRootCacheKey());

    await this.cacheManager.del(this.getGlobalCacheKey());

    this.logger.log('🧹 Dashboard cache invalidado');
  }

  @OnEvent('classroom.*')
  @OnEvent('class-period.*')
  @OnEvent('academic-year.*')
  @OnEvent('trimester.*')
  @OnEvent('attendance.*')
  @OnEvent('enrollment.*')
  @OnEvent('user.*')
  @OnEvent('data.update.*')
  async handleDataChange() {
    await this.invalidateDashboardCaches();
  }

  // ======================================================
  // BOLIVIA TIME
  // ======================================================

  private getBoliviaTime() {
    const now = new Date();

    const boliviaOffset = -4 * 60;

    const utc = now.getTime() + now.getTimezoneOffset() * 60000;

    const boliviaDate = new Date(utc + boliviaOffset * 60000);

    let dayOfWeek = boliviaDate.getDay();

    if (dayOfWeek === 0) {
      dayOfWeek = 7;
    }

    const currentHourMin = `${String(boliviaDate.getHours()).padStart(
      2,
      '0',
    )}:${String(boliviaDate.getMinutes()).padStart(2, '0')}`;

    return {
      dayOfWeek,

      currentHourMin,

      boliviaDate,
    };
  }

  // ======================================================
  // ROOT DASHBOARD
  // ======================================================

  async getRootStats(): Promise<RootStats> {
    const cacheKey = this.getRootCacheKey();
    // Tipado explícito: sin él, el valor de caché (`unknown`) volvía `{}` todo el resultado.
    const cached = await this.cacheManager.get<RootStats>(cacheKey);
    if (cached) return cached;
    return this.buildRootStats(cacheKey);
  }

  private async buildRootStats(cacheKey: string) {

    const dbStart = Date.now();
    let dbLatencyMs = 1;
    let dbSize = 'Desconocido';

    try {
      const result: any = await this.prisma.$queryRaw`
          SELECT pg_size_pretty(
            pg_database_size(current_database())
          ) as size;
        `;

      dbSize = result[0]?.size || '0 MB';
      dbLatencyMs = Math.max(1, Date.now() - dbStart);
    } catch {
      this.logger.warn('⚠️ No se pudo obtener tamaño BD');
    }

    const [
      totalUsers,
      totalRoles,
      activeUsers,
      inactiveUsers,
      pendingPasswordChange,
      rolesWithCounts,
      institution,
      activeYear,
      recentAuditLogs,
      extras,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.role.count({ where: { name: { not: 'ADMINISTRATIVO' } } }),
      this.prisma.user.count({ where: { status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { status: 'INACTIVE' } }),
      this.prisma.user.count({ where: { requiresPasswordChange: true } }),
      this.prisma.role.findMany({
        where: { name: { not: 'ADMINISTRATIVO' } },
        select: {
          name: true,
          _count: {
            select: { users: true },
          },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.institution.findFirst({
        include: {
          director: {
            select: {
              fullName: true,
              email: true,
            },
          },
        },
      }),
      this.prisma.academicYear.findFirst({
        where: { status: 'ACTIVE' },
        select: { year: true, name: true, status: true },
      }),
      this.prisma.auditLog.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              fullName: true,
              email: true,
              role: {
                select: { name: true },
              },
            },
          },
        },
      }),
      this.getRootExtras(),
    ]);

    // Role distribution mapping
    const roleDistribution = (rolesWithCounts || []).map((r) => ({
      role: r.name,
      count: r._count?.users ?? 0,
    }));

    // Services health
    let redisStatus = 'ONLINE';
    try {
      await this.cacheManager.get('health-check-ping');
    } catch {
      redisStatus = 'OFFLINE';
    }

    const uptimeSeconds = Math.floor(process.uptime());
    const hours = Math.floor(uptimeSeconds / 3600);
    const minutes = Math.floor((uptimeSeconds % 3600) / 60);
    const uptimeStr = `${hours}h ${minutes}m`;

    const servicesHealth = {
      database: 'ONLINE',
      dbLatency: `${dbLatencyMs} ms`,
      redis: redisStatus,
      apiUptime: uptimeStr,
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || 'development',
      serverTime: new Date().toISOString(),
    };

    // System Alerts
    const systemAlerts: { type: 'warning' | 'info' | 'critical'; message: string }[] = [];

    if (!institution) {
      systemAlerts.push({
        type: 'critical',
        message: 'No se ha configurado ninguna institución educativa en el sistema.',
      });
    } else if (!institution.directorId) {
      systemAlerts.push({
        type: 'warning',
        message: 'La institución no cuenta con un Director Titular asignado en funciones.',
      });
    }

    if (!activeYear) {
      systemAlerts.push({
        type: 'warning',
        message: 'No existe una Gestión Escolar activa. Las inscripciones y calificaciones están pausadas.',
      });
    }

    if (inactiveUsers > 0) {
      systemAlerts.push({
        type: 'info',
        message: `Existen ${inactiveUsers} cuenta(s) de personal en estado inactivo o suspendidas.`,
      });
    }

    const payload = {
      accounts: totalUsers,
      roles: totalRoles,
      dbSize,
      status: 'ONLINE',
      latency: `${dbLatencyMs}ms`,
      roleDistribution,
      accountStatus: {
        active: activeUsers,
        inactive: inactiveUsers,
        pendingPasswordChange,
      },
      institutionSummary: institution
        ? {
            id: institution.id,
            rueCode: institution.rueCode,
            name: institution.name,
            directorName: institution.director?.fullName ?? null,
            directorEmail: institution.director?.email ?? null,
            activeYear: activeYear?.year ?? null,
            activeYearStatus: activeYear?.status ?? null,
          }
        : null,
      servicesHealth,
      recentAuditLogs: (recentAuditLogs || []).map((log) => ({
        id: log.id,
        method: log.method,
        route: log.route,
        statusCode: log.statusCode,
        ipAddress: log.ipAddress,
        userAgent: log.userAgent,
        createdAt: log.createdAt,
        category: log.category ?? null,
        description: log.description ?? null,
        actorLabel: log.actorLabel ?? null,
        actorRole: log.actorRole ?? null,
        user: log.user
          ? {
              fullName: log.user.fullName,
              email: log.user.email,
              role: log.user.role?.name ?? null,
            }
          : null,
      })),
      systemAlerts: [...systemAlerts, ...extras.alerts],
      security: extras.security,
      communications: extras.communications,
      integrations: extras.integrations,
      activity7d: extras.activity7d,
    };

    // Cache TTL 30 seconds for live command center responsiveness
    await this.cacheManager.set(cacheKey, payload, 30);

    return payload;
  }

  // ======================================================
  // EXTRAS DEL CENTRO DE MANDO (seguridad, comunicación, actividad)
  // ======================================================

  private async getRootExtras() {
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      failedLogins24h,
      activeSessions,
      mobileSessions,
      pushDevices,
      lastNotice,
      noticesLast7d,
      activityRows,
    ] = await Promise.all([
      this.prisma.auditLog.count({
        where: {
          route: { contains: '/auth/login' },
          statusCode: { gte: 400 },
          createdAt: { gte: since24h },
        },
      }),
      this.prisma.userSession.count(),
      this.prisma.userSession.count({
        where: { deviceType: { startsWith: 'MOBILE' } },
      }),
      this.prisma.userSession.count({ where: { fcmToken: { not: null } } }),
      this.prisma.noticeBroadcast.findFirst({
        orderBy: { createdAt: 'desc' },
        select: {
          title: true,
          createdAt: true,
          recipientsCount: true,
          pushSent: true,
          pushFailed: true,
        },
      }),
      this.prisma.noticeBroadcast.count({
        where: {
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
      }),
      this.prisma.$queryRaw<
        { day: string; total: bigint; errors: bigint }[]
      >`
        SELECT to_char(created_at AT TIME ZONE 'America/La_Paz', 'YYYY-MM-DD') AS day,
               COUNT(*) AS total,
               COUNT(*) FILTER (WHERE status_code >= 400) AS errors
        FROM audit_logs
        WHERE created_at >= NOW() - INTERVAL '7 days'
        GROUP BY 1
        ORDER BY 1
      `,
    ]);

    // Serie continua de 7 días (los días sin actividad cuentan 0)
    const byDay = new Map(
      activityRows.map((r) => [r.day, { total: Number(r.total), errors: Number(r.errors) }]),
    );
    const activity7d: { day: string; total: number; errors: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/La_Paz',
      }).format(d);
      activity7d.push({ day: key, ...(byDay.get(key) ?? { total: 0, errors: 0 }) });
    }

    const integrations = {
      // Estado real: que existan las variables no garantiza que Firebase haya arrancado.
      firebase: this.firebase?.isReady ?? false,
      encryptionKeyDedicated: !!process.env.ENCRYPTION_KEY,
    };

    const alerts: { type: 'warning' | 'info' | 'critical'; message: string }[] = [];
    if (failedLogins24h >= 10) {
      alerts.push({
        type: 'warning',
        message: `${failedLogins24h} intentos de inicio de sesión fallidos en las últimas 24 horas. Revisa la auditoría.`,
      });
    }
    if (!integrations.firebase) {
      alerts.push({
        type: 'warning',
        message: 'Firebase no está configurado: los avisos push no llegarán a los celulares.',
      });
    }
    if (/\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(process.env.FRONTEND_URL || 'http://localhost')) {
      alerts.push({
        type: 'info',
        message:
          'Los enlaces RUDE (WhatsApp y push) apuntan a "localhost": los tutores no podrán abrirlos desde su celular. Configura FRONTEND_URL con la IP del PC.',
      });
    }
    if (process.env.NODE_ENV === 'production' && !integrations.encryptionKeyDedicated) {
      alerts.push({
        type: 'warning',
        message: 'Falta ENCRYPTION_KEY en producción: los datos personales cifrados usan una clave derivada.',
      });
    }

    return {
      alerts,
      activity7d,
      integrations,
      security: {
        failedLogins24h,
        activeSessions,
        mobileSessions,
        webSessions: Math.max(activeSessions - mobileSessions, 0),
      },
      communications: {
        pushDevices,
        noticesLast7d,
        lastNotice: lastNotice
          ? { ...lastNotice, createdAt: lastNotice.createdAt.toISOString() }
          : null,
      },
    };
  }

  // ======================================================
  // EXTRAS DE DIRECCIÓN: pendientes de resolver y pulso del día
  // ======================================================

  private async getDirectorExtras() {
    // Fecha de hoy en Bolivia (columna @db.Date) y su inicio de día en UTC
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/La_Paz',
    }).format(new Date());
    const startOfDay = new Date(`${today}T00:00:00-04:00`);

    const [
      enrollmentsInReview,
      dataUpdates,
      gradeChanges,
      citations,
      justifications,
      departuresToday,
      attendanceGroups,
    ] = await Promise.all([
      this.prisma.enrollment.count({
        where: { status: 'REVISION_SIE', academicYear: { status: 'ACTIVE' } },
      }),
      this.prisma.dataUpdateRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.gradeChangeRequest.count({ where: { status: 'PENDING' } }),
      this.prisma.parentCitation.count({
        where: { status: { in: ['PENDING', 'NOTIFIED', 'CONFIRMED_BY_PARENT'] } },
      }),
      this.prisma.attendanceJustification.count({ where: { status: 'PENDING' } }),
      this.prisma.studentDeparture.count({
        where: { timestamp: { gte: startOfDay } },
      }),
      // Registros de hoy: se cuentan ESTUDIANTES (no periodos) con classifyDay().
      this.prisma.attendanceRecord.findMany({
        where: {
          date: new Date(`${today}T00:00:00.000Z`),
          enrollment: { academicYear: { status: 'ACTIVE' } },
        },
        select: {
          enrollmentId: true,
          status: true,
          classPeriod: { select: { order: true } },
        },
      }),
    ]);

    const perStudent = new Map<string, { status: string; order: number }[]>();
    for (const r of attendanceGroups) {
      const list = perStudent.get(r.enrollmentId) ?? [];
      list.push({ status: r.status, order: r.classPeriod.order });
      perStudent.set(r.enrollmentId, list);
    }
    const days = tallyDays(
      Array.from(perStudent.values()).map((recs) => classifyDay(recs)),
    );
    const present = days.PRESENT;
    const late = days.LATE;
    const absent = days.ABSENT; // falta del día (ausente en todos los periodos)
    const partial = days.PARTIAL + days.ESCAPE;
    const excused = days.EXCUSED;
    const totalRecords = perStudent.size;

    return {
      pending: {
        enrollmentsInReview,
        dataUpdates,
        gradeChanges,
        citations,
        justifications,
      },
      today: {
        departures: departuresToday,
        attendance: {
          present,
          late,
          absent,
          partial,
          escapes: days.ESCAPE,
          excused,
          total: totalRecords,
          rate:
            totalRecords > 0
              ? Math.round(((present + late) / totalRecords) * 100)
              : null,
        },
      },
    };
  }

  // ======================================================
  // GLOBAL DASHBOARD
  // ======================================================

  async getGlobalStats(): Promise<GlobalStats> {
    const cacheKey = this.getGlobalCacheKey();
    // Tipado explícito: sin él, el valor de caché (`unknown`) volvía `{}` todo el resultado.
    const cached = await this.cacheManager.get<GlobalStats>(cacheKey);
    if (cached) return cached;
    return this.buildGlobalStats(cacheKey);
  }

  private async buildGlobalStats(cacheKey: string) {

    const [
      activeStudents,
      activeClassrooms,
      assignedTeachers,
      totalTeachers,
      institution,
    ] = await Promise.all([
      this.prisma.enrollment.count({
        where: {
          academicYear: {
            status: 'ACTIVE',
          },
          status: 'INSCRITO',
        },
      }),

      this.prisma.classroom.count({
        where: {
          academicYear: {
            status: 'ACTIVE',
          },
        },
      }),

      this.prisma.user.count({
        where: {
          status: 'ACTIVE',
          teacherAssignments: {
            some: {
              classroom: {
                academicYear: {
                  status: 'ACTIVE',
                },
              },
            },
          },
        },
      }),

      this.prisma.user.count({
        where: {
          status: 'ACTIVE',
          role: {
            name: 'DOCENTE',
          },
        },
      }),

      this.institutionConfig.getOrNull(),
    ]);

    const extras = await this.getDirectorExtras();

    const payload = {
      students: activeStudents,
      teachers: totalTeachers,
      assignedTeachers,
      totalTeachers,
      classrooms: activeClassrooms,
      pending: extras.pending,
      today: extras.today,
      lastSync: institution?.updatedAt
        ? new Date(institution.updatedAt).toLocaleDateString('es-BO')
        : 'Hoy',
    };

    // 🔥 FIX TTL
    await this.cacheManager.set(cacheKey, payload, 60 * 5);

    return payload;
  }

  // ======================================================
  // TEACHER DASHBOARD
  // ======================================================

  async getTeacherStats(userId: string) {
    const cacheKey = this.getTeacherCacheKey(userId);

    // 🔥 SHORT CACHE
    const cached = await this.cacheManager.get(cacheKey);

    if (cached) {
      return cached;
    }

    const { dayOfWeek, currentHourMin } = this.getBoliviaTime();

    // ¿Hay clases? Solo con la gestión activa ya empezada y aún no terminada.
    // En vacaciones (p. ej. 2026 cerrada y 2027 desde febrero) no hay agenda ni
    // asistencia pendiente: el panel muestra el resultado de la última gestión.
    const session = await this.getTeacherSession();
    const slotYear = session.inSession ? session.activeYear!.id : NO_YEAR;

    const nextSlotPromise = this.prisma.scheduleSlot.findFirst({
      where: {
        academicYearId: slotYear,
        teacherAssignment: {
          teacherId: userId,
        },

        dayOfWeek,

        classPeriod: {
          startTime: {
            gte: currentHourMin,
          },
        },
      },

      include: {
        classPeriod: true,

        teacherAssignment: {
          include: {
            subject: true,
          },
        },

        classroom: true,
      },

      orderBy: {
        classPeriod: {
          startTime: 'asc',
        },
      },
    });

    const studentsCountPromise = this.prisma.enrollment.count({
      where: {
        status: 'INSCRITO',

        academicYear: {
          status: 'ACTIVE',
        },

        classroom: {
          subjectAssignments: {
            some: {
              teacherId: userId,
            },
          },
        },
      },
    });

    const activeTrimesterPromise = this.prisma.trimester.findFirst({
      where: {
        isOpen: true,

        academicYear: {
          status: 'ACTIVE',
        },
      },
    });

    const classesTodayPromise = this.prisma.scheduleSlot.count({
      where: {
        academicYearId: slotYear,
        teacherAssignment: {
          teacherId: userId,
        },

        dayOfWeek,
      },
    });

    const [nextSlot, studentsCount, activeTrimester, classesToday] =
      await Promise.all([
        nextSlotPromise,

        studentsCountPromise,

        activeTrimesterPromise,

        classesTodayPromise,
      ]);

    // ── Agenda de hoy + asistencia realmente tomada ─────────────────────
    const todaySlots = await this.prisma.scheduleSlot.findMany({
      where: { academicYearId: slotYear, teacherAssignment: { teacherId: userId }, dayOfWeek },
      include: {
        classPeriod: true,
        teacherAssignment: { include: { subject: true } },
        classroom: true,
      },
      orderBy: { classPeriod: { startTime: 'asc' } },
    });

    const { boliviaDate } = this.getBoliviaTime();
    const todayDate = new Date(
      Date.UTC(
        boliviaDate.getFullYear(),
        boliviaDate.getMonth(),
        boliviaDate.getDate(),
      ),
    );

    const takenRecords = todaySlots.length
      ? await this.prisma.attendanceRecord.findMany({
          where: {
            date: todayDate,
            classPeriodId: {
              in: todaySlots.map((sl) => sl.classPeriodId),
            },
            enrollment: {
              classroomId: { in: todaySlots.map((sl) => sl.classroomId) },
            },
          },
          select: {
            classPeriodId: true,
            enrollment: { select: { classroomId: true } },
          },
          distinct: ['classPeriodId', 'enrollmentId'],
        })
      : [];
    const takenSet = new Set(
      takenRecords.map((r) => `${r.enrollment.classroomId}_${r.classPeriodId}`),
    );

    const todaySchedule = todaySlots.map((sl) => {
      const started = sl.classPeriod.startTime <= currentHourMin;
      const finished = sl.classPeriod.endTime < currentHourMin;
      return {
        id: sl.id,
        startTime: sl.classPeriod.startTime,
        endTime: sl.classPeriod.endTime,
        subject: sl.teacherAssignment.subject.name,
        group: `${sl.classroom.grade} "${sl.classroom.section}"`,
        status: finished ? 'DONE' : started ? 'NOW' : 'UPCOMING',
        attendanceTaken: takenSet.has(`${sl.classroomId}_${sl.classPeriodId}`),
      };
    });

    const startedSlots = todaySchedule.filter((x) => x.status !== 'UPCOMING');
    const pendingAttendance = startedSlots.filter(
      (x) => !x.attendanceTaken,
    ).length;

    // Si ya no quedan clases hoy, mostrar la primera del próximo día con clases
    let nextClassDay: string | null = null;
    let fallbackSlot: typeof nextSlot = null;
    if (!nextSlot && session.inSession) {
      const DAY_NAMES = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
      for (let i = 1; i <= 7 && !fallbackSlot; i++) {
        const dow = ((dayOfWeek - 1 + i) % 7) + 1;
        fallbackSlot = await this.prisma.scheduleSlot.findFirst({
          where: { academicYearId: slotYear, teacherAssignment: { teacherId: userId }, dayOfWeek: dow },
          include: {
            classPeriod: true,
            teacherAssignment: { include: { subject: true } },
            classroom: true,
          },
          orderBy: { classPeriod: { startTime: 'asc' } },
        });
        if (fallbackSlot) nextClassDay = i === 1 ? 'Mañana' : DAY_NAMES[dow];
      }
    }
    const shownSlot = nextSlot ?? fallbackSlot;

    // ── Notas pendientes del trimestre abierto ──────────────────────────
    let pendingGrades: Array<{
      assignmentId: string;
      subject: string;
      group: string;
      missing: number;
      total: number;
    }> = [];
    if (activeTrimester) {
      const myAssignments = await this.prisma.teacherAssignment.findMany({
        where: {
          teacherId: userId,
          classroom: { academicYear: { status: 'ACTIVE' } },
        },
        select: {
          id: true,
          subject: { select: { name: true } },
          classroom: {
            select: {
              grade: true,
              section: true,
              _count: { select: { enrollments: { where: { status: 'INSCRITO' } } } },
            },
          },
        },
      });
      const graded = myAssignments.length
        ? await this.prisma.grade.groupBy({
            by: ['teacherAssignmentId'],
            where: {
              trimesterId: activeTrimester.id,
              teacherAssignmentId: { in: myAssignments.map((a) => a.id) },
              totalScore: { not: null },
              enrollment: { status: 'INSCRITO' },
            },
            _count: { _all: true },
          })
        : [];
      const gradedMap = new Map(
        graded.map((g) => [g.teacherAssignmentId, g._count._all]),
      );
      pendingGrades = myAssignments
        .map((a) => {
          const total = a.classroom._count.enrollments;
          return {
            assignmentId: a.id,
            subject: a.subject.name,
            group: `${a.classroom.grade} "${a.classroom.section}"`,
            total,
            missing: Math.max(0, total - (gradedMap.get(a.id) ?? 0)),
          };
        })
        .filter((x) => x.missing > 0 && x.total > 0)
        .sort((x, y) => y.missing - x.missing);
    }

    const payload = {
      nextClassTime: shownSlot ? shownSlot.classPeriod.startTime : '--:--',

      nextSubject: shownSlot
        ? shownSlot.teacherAssignment.subject.name
        : 'SIN CLASES',

      nextGroup: shownSlot
        ? `${shownSlot.classroom.grade} "${shownSlot.classroom.section}"`
        : 'LIBRE',

      studentsCount,

      // Estado real: al día si todas las clases ya iniciadas tienen asistencia
      attendanceStatus:
        classesToday > 0 && pendingAttendance > 0 ? 'Pendiente hoy' : 'Al día',

      currentTrimester: activeTrimester
        ? activeTrimester.name.replace('_', ' ')
        : 'Cerrado',

      // Extras aditivos (clientes antiguos los ignoran)
      pendingGrades,
      nextClassDay,
      classesToday,
      pendingAttendance,
      todaySchedule,

      // Vacaciones: sin clases; resultado de la última gestión y carga de la próxima.
      mode: session.inSession ? ('IN_SESSION' as const) : ('VACATION' as const),
      upcomingYear:
        session.activeYear && !session.started
          ? { year: session.activeYear.year, startDate: session.activeYear.startDate }
          : null,
      nextYearLoad:
        session.inSession || !session.activeYear
          ? []
          : await this.teacherLoad(userId, session.activeYear.id),
      yearSummary:
        session.inSession || !session.lastClosed
          ? null
          : await this.getTeacherYearSummary(userId, session.lastClosed.id),
    };

    // 🔥 SHORT CACHE
    await this.cacheManager.set(cacheKey, payload, 60);

    return payload;
  }

  /** Gestión activa, si ya empezó y si hay clases hoy; y la última cerrada. */
  private async getTeacherSession() {
    const { boliviaDate } = this.getBoliviaTime();
    const today = new Date(
      Date.UTC(boliviaDate.getFullYear(), boliviaDate.getMonth(), boliviaDate.getDate()),
    );
    const [activeYear, lastClosed] = await Promise.all([
      this.prisma.academicYear.findFirst({
        where: { status: 'ACTIVE' },
        select: { id: true, year: true, startDate: true, endDate: true },
      }),
      this.prisma.academicYear.findFirst({
        where: { status: 'CLOSED' },
        orderBy: { year: 'desc' },
        select: { id: true, year: true },
      }),
    ]);
    const started = !!activeYear && activeYear.startDate <= today;
    const inSession = started && activeYear!.endDate >= today;
    return { activeYear, lastClosed, started, inSession };
  }

  /** Materias y cursos del docente en una gestión. */
  private async teacherLoad(userId: string, academicYearId: string) {
    const rows = await this.prisma.teacherAssignment.findMany({
      where: { teacherId: userId, classroom: { academicYearId } },
      select: {
        subject: { select: { name: true } },
        classroom: { select: { grade: true, section: true, level: true } },
      },
      orderBy: [{ classroom: { level: 'asc' } }, { classroom: { grade: 'asc' } }],
    });
    return rows.map((r) => ({
      subject: r.subject.name,
      group: `${r.classroom.grade} "${r.classroom.section}"`,
      grade: r.classroom.grade,
      section: r.classroom.section,
      level: r.classroom.level,
    }));
  }

  /**
   * Resultado de una gestión para el docente: estudiantes, promedio y aprobados
   * por materia y curso, promovidos/retenidos de sus cursos y su asistencia.
   * Sin `academicYearId`, la última gestión cerrada.
   */
  async getTeacherYearSummary(userId: string, academicYearId?: string) {
    const year = academicYearId
      ? await this.prisma.academicYear.findUnique({
          where: { id: academicYearId },
          select: { id: true, year: true, status: true },
        })
      : await this.prisma.academicYear.findFirst({
          where: { status: 'CLOSED' },
          orderBy: { year: 'desc' },
          select: { id: true, year: true, status: true },
        });
    if (!year) return null;

    const studied = { in: ['INSCRITO' as const, 'OBSERVADO' as const] };
    const assignments = await this.prisma.teacherAssignment.findMany({
      where: { teacherId: userId, classroom: { academicYearId: year.id } },
      select: {
        id: true,
        subject: { select: { name: true } },
        classroom: {
          select: {
            id: true,
            grade: true,
            section: true,
            level: true,
            _count: { select: { enrollments: { where: { status: studied } } } },
          },
        },
      },
      orderBy: [{ classroom: { level: 'asc' } }, { classroom: { grade: 'asc' } }],
    });
    const ids = assignments.map((a) => a.id);
    const classroomIds = [...new Set(assignments.map((a) => a.classroom.id))];

    const graded = {
      teacherAssignmentId: { in: ids },
      annualAverage: { not: null },
      enrollment: { status: studied },
    };
    const [averages, approvals, outcomes, attendance] = ids.length
      ? await Promise.all([
          this.prisma.annualSubjectSummary.groupBy({
            by: ['teacherAssignmentId'],
            where: graded,
            _avg: { annualAverage: true },
          }),
          this.prisma.annualSubjectSummary.groupBy({
            by: ['teacherAssignmentId', 'isApproved'],
            where: graded,
            _count: { _all: true },
          }),
          this.prisma.enrollment.groupBy({
            by: ['promotionStatus'],
            where: { academicYearId: year.id, classroomId: { in: classroomIds }, status: studied },
            _count: { _all: true },
          }),
          this.prisma.attendanceRecord.groupBy({
            by: ['status'],
            where: { teacherAssignmentId: { in: ids } },
            _count: { _all: true },
          }),
        ])
      : [[], [], [], []];

    const avgBy = new Map(averages.map((a) => [a.teacherAssignmentId, a._avg.annualAverage]));
    const countOf = (id: string, ok: boolean) =>
      approvals.find((x) => x.teacherAssignmentId === id && x.isApproved === ok)?._count._all ?? 0;
    const outcome = (k: string) => outcomes.find((o) => o.promotionStatus === k)?._count._all ?? 0;
    const att = (k: string) => attendance.find((a) => a.status === k)?._count._all ?? 0;
    const attTotal = attendance.reduce((n, a) => n + a._count._all, 0);
    const attended = att('PRESENT') + att('LATE');

    return {
      year,
      studentsCount: outcomes.reduce((n, o) => n + o._count._all, 0),
      outcomes: {
        promoted: outcome('PROMOVIDO'),
        retained: outcome('RETENIDO'),
        graduated: outcome('EGRESADO'),
        pending: outcome('PENDING'),
      },
      attendance: {
        total: attTotal,
        present: att('PRESENT'),
        late: att('LATE'),
        absent: att('ABSENT'),
        excused: att('EXCUSED'),
        rate: attTotal ? Math.round((attended / attTotal) * 1000) / 10 : null,
      },
      courses: assignments.map((a) => {
        const avg = avgBy.get(a.id);
        return {
          assignmentId: a.id,
          subject: a.subject.name,
          group: `${a.classroom.grade} "${a.classroom.section}"`,
          grade: a.classroom.grade,
          section: a.classroom.section,
          level: a.classroom.level,
          students: a.classroom._count.enrollments,
          average: avg == null ? null : Math.round(avg),
          approved: countOf(a.id, true),
          failed: countOf(a.id, false),
        };
      }),
    };
  }

  // ======================================================
  // SECRETARÍA
  // ======================================================

  /**
   * Panel de secretaría para una gestión (la indicada, la activa o la última en
   * planificación): estado de las inscripciones, trámites pendientes que le
   * tocan (solicitudes RUDE de apoderados, fichas por completar, estudiantes sin
   * apoderado, observados), cupos por curso y últimas inscripciones.
   */
  async getSecretaryStats(academicYearId?: string) {
    const year = academicYearId
      ? await this.prisma.academicYear.findUnique({ where: { id: academicYearId }, select: { id: true, year: true, status: true } })
      : ((await this.prisma.academicYear.findFirst({ where: { status: 'ACTIVE' }, select: { id: true, year: true, status: true } })) ??
        (await this.prisma.academicYear.findFirst({
          where: { status: 'PLANNING' },
          orderBy: { year: 'desc' },
          select: { id: true, year: true, status: true },
        })));
    if (!year) return null;

    const inYear = { academicYearId: year.id };
    const activeYear = { academicYear: { status: 'ACTIVE' as const } };
    // Ocupan cupo mientras no se retiren, trasladen o rechacen.
    const holdsSeat = { in: ['INSCRITO', 'REVISION_SIE', 'OBSERVADO'] as ('INSCRITO' | 'REVISION_SIE' | 'OBSERVADO')[] };
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [byStatus, newThisWeek, withoutRude, withoutGuardian, pendingUpdates, oldestUpdate, classrooms, seats, recent] =
      await Promise.all([
        this.prisma.enrollment.groupBy({ by: ['status'], where: inYear, _count: { _all: true } }),
        this.prisma.enrollment.count({ where: { ...inYear, date: { gte: weekAgo } } }),
        this.prisma.enrollment.count({ where: { ...inYear, status: holdsSeat, rudeRecord: { is: null } } }),
        this.prisma.enrollment.count({ where: { ...inYear, status: holdsSeat, student: { guardians: { none: {} } } } }),
        // Igual que la bandeja de actualizaciones: los apoderados solo actualizan
        // la inscripción de la gestión activa.
        this.prisma.dataUpdateRequest.count({ where: { status: 'PENDING', enrollment: activeYear } }),
        this.prisma.dataUpdateRequest.findFirst({
          where: { status: 'PENDING', enrollment: activeYear },
          orderBy: { createdAt: 'asc' },
          select: { createdAt: true },
        }),
        this.prisma.classroom.findMany({
          where: inYear,
          select: { id: true, level: true, grade: true, section: true, shift: true, capacity: true },
        }),
        this.prisma.enrollment.groupBy({ by: ['classroomId'], where: { ...inYear, status: holdsSeat }, _count: { _all: true } }),
        this.prisma.enrollment.findMany({
          where: inYear,
          orderBy: { date: 'desc' },
          take: 6,
          select: {
            id: true,
            date: true,
            status: true,
            enrollmentType: true,
            student: { select: { names: true, lastNamePaterno: true, lastNameMaterno: true } },
            classroom: { select: { level: true, grade: true, section: true } },
          },
        }),
      ]);

    const count = (st: string) => byStatus.find((b) => b.status === st)?._count._all ?? 0;
    const taken = new Map(seats.map((s) => [s.classroomId, s._count._all]));
    const rooms = classrooms
      .map((c) => ({
        id: c.id,
        level: c.level,
        grade: c.grade,
        section: c.section,
        shift: c.shift,
        capacity: c.capacity,
        enrolled: taken.get(c.id) ?? 0,
      }))
      .sort((a, b) => b.enrolled / (b.capacity || 1) - a.enrolled / (a.capacity || 1));
    const capacity = rooms.reduce((n, r) => n + r.capacity, 0);
    const enrolled = rooms.reduce((n, r) => n + r.enrolled, 0);

    return {
      academicYear: year,
      enrollments: {
        inscribed: count('INSCRITO'),
        inReview: count('REVISION_SIE'),
        observed: count('OBSERVADO'),
        withdrawn: count('RETIRADO') + count('TRASLADO'),
        rejected: count('RECHAZADO'),
        newThisWeek,
      },
      pending: {
        dataUpdates: pendingUpdates,
        oldestDataUpdateAt: oldestUpdate?.createdAt ?? null,
        withoutRude,
        withoutGuardian,
        observed: count('OBSERVADO'),
      },
      seats: {
        capacity,
        enrolled,
        free: Math.max(0, capacity - enrolled),
        fullClassrooms: rooms.filter((r) => r.capacity > 0 && r.enrolled >= r.capacity).length,
        classrooms: rooms,
      },
      recent: recent.map((e) => ({
        id: e.id,
        date: e.date,
        status: e.status,
        type: e.enrollmentType,
        studentName: [e.student.lastNamePaterno, e.student.lastNameMaterno, e.student.names].filter(Boolean).join(' '),
        classroom: e.classroom,
      })),
    };
  }

  // ======================================================
  // REGENCIA: asistencia del día, convivencia y citaciones
  // ======================================================

  /**
   * Panel de regencia de la gestión activa: cómo va la asistencia hoy (con las
   * fugas por nombre), las citaciones a padres por atender, los estudiantes que
   * más faltan o llegan tarde y las últimas faltas disciplinarias.
   */
  async getRegencyStats() {
    const year = await this.prisma.academicYear.findFirst({
      where: { status: 'ACTIVE' },
      select: { id: true, year: true },
    });
    if (!year) return null;

    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());
    const startOfDay = new Date(`${today}T00:00:00-04:00`);
    const monthAgo = new Date(`${today}T00:00:00.000Z`);
    monthAgo.setUTCDate(monthAgo.getUTCDate() - 30);
    const inYear = { academicYearId: year.id };
    const open = { in: ['PENDING', 'NOTIFIED', 'CONFIRMED_BY_PARENT'] as ('PENDING' | 'NOTIFIED' | 'CONFIRMED_BY_PARENT')[] };
    const studentSel = { select: { id: true, names: true, lastNamePaterno: true, lastNameMaterno: true } };

    const [
      todayRecords,
      departuresToday,
      upcomingCitations,
      overdueCitations,
      openCitations,
      pendingJustifications,
      faultsByType,
      activeSanctions,
      recentFaults,
      monthTally,
      repeatOffenders,
      classroomOf,
    ] = await Promise.all([
      this.prisma.attendanceRecord.findMany({
        where: { date: new Date(`${today}T00:00:00.000Z`), enrollment: inYear },
        select: { enrollmentId: true, status: true, classPeriod: { select: { order: true } } },
      }),
      this.prisma.studentDeparture.count({ where: { timestamp: { gte: startOfDay } } }),
      this.prisma.parentCitation.findMany({
        where: { status: open, scheduledDate: { gte: startOfDay } },
        orderBy: { scheduledDate: 'asc' },
        take: 6,
        select: {
          id: true,
          citationNumber: true,
          title: true,
          reason: true,
          status: true,
          scheduledDate: true,
          student: studentSel,
        },
      }),
      // Fecha pasada y sin cerrar: hay que registrar si el padre vino o no.
      this.prisma.parentCitation.count({ where: { status: open, scheduledDate: { lt: startOfDay } } }),
      this.prisma.parentCitation.count({ where: { status: open } }),
      this.prisma.attendanceJustification.count({ where: { status: 'PENDING', enrollment: inYear } }),
      this.prisma.disciplinaryRecord.groupBy({ by: ['faultType'], where: inYear, _count: { _all: true } }),
      this.prisma.disciplinaryRecord.count({ where: { ...inYear, sanctionStatus: 'ACTIVE', sanction: { not: null } } }),
      this.prisma.disciplinaryRecord.findMany({
        where: inYear,
        orderBy: { incidentDate: 'desc' },
        take: 5,
        select: { id: true, faultType: true, title: true, incidentDate: true, student: studentSel },
      }),
      // Periodos con falta o atraso en los últimos 30 días, por estudiante.
      this.prisma.attendanceRecord.groupBy({
        by: ['enrollmentId', 'status'],
        where: { enrollment: inYear, date: { gte: monthAgo }, status: { in: ['ABSENT', 'LATE'] } },
        _count: { _all: true },
      }),
      this.prisma.disciplinaryRecord.groupBy({
        by: ['studentId'],
        where: inYear,
        _count: { _all: true },
        having: { studentId: { _count: { gte: 2 } } },
      }),
      this.prisma.enrollment.findMany({
        where: { ...inYear, status: { in: ['INSCRITO', 'REVISION_SIE', 'OBSERVADO'] } },
        select: {
          id: true,
          studentId: true,
          classroom: { select: { level: true, grade: true, section: true } },
          student: studentSel,
        },
      }),
    ]);

    type StudentRow = { id: string; names: string; lastNamePaterno: string | null; lastNameMaterno: string | null };
    const nameOf = (s: StudentRow) => [s.lastNamePaterno, s.lastNameMaterno, s.names].filter(Boolean).join(' ');
    const byEnrollment = new Map(classroomOf.map((e) => [e.id, e]));
    const roomByStudent = new Map(classroomOf.map((e) => [e.studentId, e.classroom]));
    const who = (s: StudentRow) => ({ id: s.id, name: nameOf(s), classroom: roomByStudent.get(s.id) ?? null });

    // Hoy: un estado por estudiante (no por periodo), con las fugas por nombre.
    const perStudent = new Map<string, { status: string; order: number }[]>();
    for (const r of todayRecords) {
      const list = perStudent.get(r.enrollmentId) ?? [];
      list.push({ status: r.status, order: r.classPeriod.order });
      perStudent.set(r.enrollmentId, list);
    }
    const classified = Array.from(perStudent.entries()).map(([enrollmentId, recs]) => ({
      enrollmentId,
      status: classifyDay(recs),
    }));
    const days = tallyDays(classified.map((c) => c.status));
    const total = perStudent.size;
    const escapes = classified
      .filter((c) => c.status === 'ESCAPE')
      .map((c) => byEnrollment.get(c.enrollmentId))
      .filter((e): e is NonNullable<typeof e> => !!e)
      .map((e) => who(e.student));

    // A seguir: los que más periodos faltaron o llegaron tarde en 30 días.
    const tally = new Map<string, { absent: number; late: number }>();
    for (const g of monthTally) {
      const t = tally.get(g.enrollmentId) ?? { absent: 0, late: 0 };
      if (g.status === 'ABSENT') t.absent += g._count._all;
      else t.late += g._count._all;
      tally.set(g.enrollmentId, t);
    }
    const watchlist = Array.from(tally.entries())
      .map(([enrollmentId, t]) => ({ e: byEnrollment.get(enrollmentId), ...t }))
      .filter((x): x is typeof x & { e: NonNullable<typeof x.e> } => !!x.e)
      .sort((a, b) => b.absent * 2 + b.late - (a.absent * 2 + a.late))
      .slice(0, 6)
      .map((x) => ({ ...who(x.e.student), absentPeriods: x.absent, latePeriods: x.late }));

    const faults = (t: string) => faultsByType.find((f) => f.faultType === t)?._count._all ?? 0;

    return {
      academicYear: year,
      today: {
        date: today,
        departures: departuresToday,
        attendance: {
          present: days.PRESENT,
          late: days.LATE,
          absent: days.ABSENT,
          partial: days.PARTIAL,
          escapes: days.ESCAPE,
          excused: days.EXCUSED,
          total,
          rate: total > 0 ? Math.round(((days.PRESENT + days.LATE) / total) * 100) : null,
        },
        escapes,
      },
      pending: {
        overdueCitations,
        openCitations,
        justifications: pendingJustifications,
        activeSanctions,
      },
      citations: upcomingCitations.map((c) => ({
        id: c.id,
        number: c.citationNumber,
        title: c.title,
        reason: c.reason,
        status: c.status,
        scheduledDate: c.scheduledDate,
        student: who(c.student),
      })),
      discipline: {
        leve: faults('LEVE'),
        grave: faults('GRAVE'),
        muyGrave: faults('MUY_GRAVE'),
        repeatOffenders: repeatOffenders.length,
        recent: recentFaults.map((f) => ({
          id: f.id,
          faultType: f.faultType,
          title: f.title,
          incidentDate: f.incidentDate,
          student: who(f.student),
        })),
      },
      watchlist,
    };
  }
}

/** Id que no existe: sin clases (vacaciones). */
const NO_YEAR = '00000000-0000-0000-0000-000000000000';

type RootStats = Awaited<ReturnType<DashboardService['buildRootStats']>>;
type GlobalStats = Awaited<ReturnType<DashboardService['buildGlobalStats']>>;
