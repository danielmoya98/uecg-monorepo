import { classifyDay, tallyDays } from '../attendance/day-status';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DELETABLE_STATUSES, SEAT_STATUSES, WITHDRAWN_STATUSES } from './enrollment-rules';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateEnrollmentDto } from './dto/update-enrollment.dto';
import { QueryEnrollmentDto } from './dto/query-enrollment.dto';
import { EnrollmentLiveCheckDto } from './dto/live-check.dto';
import { Prisma } from '../../prisma/generated/client';
import { EncryptionService } from '../common/services/encryption.service';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { everyWordIn } from '../common/helpers/search-words';
import { nullsLast, sortOrder, type SortColumns } from '../common/helpers/sort';

/** Columnas ordenables de Población escolar e Inscripciones (`?sort=student`, `?sort=-course`). */
const ENROLLMENT_SORT: SortColumns<Prisma.EnrollmentOrderByWithRelationInput> = {
  student: (dir) => [
    { student: { lastNamePaterno: nullsLast(dir) } },
    { student: { lastNameMaterno: nullsLast(dir) } },
    { student: { names: dir } },
  ],
  course: (dir) => [
    { classroom: { level: dir } },
    { classroom: { grade: dir } },
    { classroom: { section: dir } },
    { student: { lastNamePaterno: nullsLast('asc') } },
    { student: { lastNameMaterno: nullsLast('asc') } },
    { student: { names: 'asc' } },
  ],
  status: (dir) => [{ status: dir }, { date: 'desc' }],
  type: (dir) => [{ enrollmentType: dir }, { date: 'desc' }],
  date: (dir) => [{ date: dir }],
};

@Injectable()
export class EnrollmentsService {
  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService,
  ) {}

  // ==========================================
  // 🔥 HELPER: FILTRO ABAC INTELIGENTE
  // ==========================================
  private getAbacScope(user: AuthenticatedUser): Prisma.EnrollmentWhereInput {
    const permissions = user?.permissions || [];

    // Verificamos si es un administrador con visión global
    const isPowerUser =
      permissions.includes(SystemPermissions.MANAGE_ALL) ||
      permissions.includes(SystemPermissions.READ_ALL_ENROLLMENT) ||
      permissions.includes(SystemPermissions.WRITE_ANY_ENROLLMENT);

    if (isPowerUser) return {}; // Devuelve todo

    // Si es docente (tiene read:own), solo ve estudiantes de sus cursos
    return {
      classroom: {
        OR: [
          { advisorId: user.userId },
          { subjectAssignments: { some: { teacherId: user.userId } } },
        ],
      },
    };
  }

  /**
   * A quién pertenecen la CI y el código RUDE escritos en una ficha. El código solo se
   * informa si es de otro estudiante (no del dueño de esa CI ni de la inscripción editada).
   */
  async liveCheck(dto: EnrollmentLiveCheckDto) {
    const select = {
      id: true,
      names: true,
      lastNamePaterno: true,
      lastNameMaterno: true,
      enrollments: {
        orderBy: { academicYear: { year: 'desc' } },
        select: {
          academicYearId: true,
          academicYear: { select: { year: true } },
          classroom: { select: { grade: true, section: true, level: true } },
        },
      },
    } satisfies Prisma.StudentSelect;
    const ci = dto.ci?.trim();
    const rudeCode = dto.rudeCode?.trim();

    const [byCi, byRude, edited] = await Promise.all([
      ci
        ? this.prisma.student.findFirst({
            where: { ciHash: { in: this.encryptionService.ciSearchHashes(ci) } },
            select,
          })
        : null,
      rudeCode
        ? this.prisma.student.findFirst({
            where: { rudeCode: { equals: rudeCode, mode: 'insensitive' } },
            select,
          })
        : null,
      dto.enrollmentId
        ? this.prisma.enrollment.findUnique({ where: { id: dto.enrollmentId }, select: { studentId: true } })
        : null,
    ]);

    const owner = (student: typeof byCi) => {
      if (!student) return null;
      const inYear = student.enrollments.find((e) => e.academicYearId === dto.academicYearId);
      return {
        studentName: [student.lastNamePaterno, student.lastNameMaterno, student.names].filter(Boolean).join(' '),
        lastYear: student.enrollments[0]?.academicYear.year ?? null,
        /** Curso en la gestión elegida, si ya está inscrito en ella. */
        enrolledIn: inYear?.classroom ?? null,
      };
    };
    const sameStudent = !!byRude && (byRude.id === byCi?.id || byRude.id === edited?.studentId);
    return {
      ci: byCi && byCi.id === edited?.studentId ? null : owner(byCi),
      rudeCode: sameStudent ? null : owner(byRude),
    };
  }

  async create(createEnrollmentDto: any) {
    const payload = createEnrollmentDto;

    // Fecha de nacimiento real: no futura (el DTO ya exige el formato AAAA-MM-DD).
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date());
    if (typeof payload.birthDate === 'string' && payload.birthDate.slice(0, 10) > today) {
      throw new BadRequestException('La fecha de nacimiento no puede ser futura.');
    }

    return await this.prisma.$transaction(async (tx) => {
      // 1. BLOQUEO DE FILA PARA EVITAR CONDICIÓN DE CARRERA
      const classroomLock = await tx.$queryRaw<any[]>`
        SELECT id, capacity, grade, section, academic_year_id FROM classrooms WHERE id = ${payload.classroomId} FOR UPDATE
      `;

      if (!classroomLock || classroomLock.length === 0) {
        throw new NotFoundException('El curso no existe.');
      }
      const classroom = classroomLock[0];

      // La inscripción es de la gestión del curso elegido: la activa o la que
      // se prepara (en planificación). En una gestión cerrada ya no se inscribe.
      const classroomYear = await tx.academicYear.findUnique({
        where: { id: classroom.academic_year_id },
        select: { id: true, status: true },
      });
      if (!classroomYear || classroomYear.status === 'CLOSED') {
        throw new BadRequestException('La gestión de ese curso está cerrada: no admite inscripciones.');
      }

      const occupiedSeats = await tx.enrollment.count({
        where: {
          classroomId: payload.classroomId,
          status: { in: SEAT_STATUSES },
        },
      });

      if (occupiedSeats >= classroom.capacity) {
        throw new BadRequestException(
          'El curso ya no tiene cupos disponibles.',
        );
      }

      // 2. SINCRONIZACIÓN DEL ESTUDIANTE (CON BÓVEDA DE DATOS)
      let student;
      if (payload.ci) {
        const studentCiHash = this.encryptionService.generateCiIndex(
          payload.ci,
        ) as string;
        const studentCiEnc = this.encryptionService.encrypt(payload.ci);

        student = await tx.student.upsert({
          where: { ciHash: studentCiHash },
          update: {
            hasDisability: payload.hasDisability,
            hasAutism: payload.hasAutism,
            ci: studentCiEnc,
          },
          create: {
            ciHash: studentCiHash,
            ci: studentCiEnc,
            documentType: payload.documentType,
            names: payload.names,
            lastNamePaterno: payload.lastNamePaterno,
            lastNameMaterno: payload.lastNameMaterno,
            gender: payload.gender,
            birthDate: new Date(payload.birthDate),
            birthCountry: payload.birthCountry,
            rudeCode: payload.rudeCode || null,
          },
        });
      } else {
        student = await tx.student.create({
          data: {
            documentType: payload.documentType,
            names: payload.names,
            lastNamePaterno: payload.lastNamePaterno,
            lastNameMaterno: payload.lastNameMaterno,
            gender: payload.gender,
            birthDate: new Date(payload.birthDate),
            birthCountry: payload.birthCountry,
            rudeCode: payload.rudeCode || null,
          },
        });
      }

      // 3. SINCRONIZACIÓN DE TUTORES (CON BÓVEDA DE DATOS)
      if (payload.guardians && payload.guardians.length > 0) {
        for (const tutor of payload.guardians) {
          const tutorCiHash = this.encryptionService.generateCiIndex(
            tutor.ci,
          ) as string;
          const tutorCiEnc = this.encryptionService.encrypt(tutor.ci);

          const guardian = await tx.guardian.upsert({
            where: { ciHash: tutorCiHash },
            update: {
              ci: tutorCiEnc,
              phone: tutor.phone
                ? this.encryptionService.encrypt(tutor.phone)
                : null,
              occupation: tutor.occupation,
              educationLevel: tutor.educationLevel,
            },
            create: {
              ciHash: tutorCiHash,
              ci: tutorCiEnc,
              names: tutor.names,
              lastNamePaterno: tutor.lastNamePaterno,
              lastNameMaterno: tutor.lastNameMaterno,
              phone: tutor.phone
                ? this.encryptionService.encrypt(tutor.phone)
                : null,
              occupation: tutor.occupation,
              educationLevel: tutor.educationLevel,
            },
          });

          await tx.studentGuardian.upsert({
            where: {
              studentId_guardianId: {
                studentId: student.id,
                guardianId: guardian.id,
              },
            },
            update: { relationship: tutor.relationship },
            create: {
              studentId: student.id,
              guardianId: guardian.id,
              relationship: tutor.relationship,
            },
          });
        }
      }

      // 4. CREACIÓN DEL EVENTO ANUAL
      const enrollment = await tx.enrollment.create({
        data: {
          studentId: student.id,
          classroomId: payload.classroomId,
          academicYearId: classroomYear.id,
          enrollmentType: payload.enrollmentType,
          status: 'REVISION_SIE',
        },
      });

      // 5. VOLCADO DEL FORMULARIO SOCIOECONÓMICO
      await tx.rudeRecord.create({
        data: {
          enrollmentId: enrollment.id,
          department: payload.department,
          province: payload.province,
          municipality: payload.municipality,
          street: payload.street
            ? this.encryptionService.encrypt(payload.street)
            : null,
          cellphone: payload.cellphone
            ? this.encryptionService.encrypt(payload.cellphone)
            : null,
          nativeLanguage: payload.nativeLanguage,
          transportType: payload.transportType,
          transportTime: payload.transportTime,
          livesWith: payload.livesWith,
        },
      });

      return enrollment;
    });
  }

  /** «Pendiente» incluye a quien todavía no tiene ningún documento registrado. */
  private physicalFolderWhere(delivered: boolean): Prisma.EnrollmentWhereInput {
    const path = ['physicalFolder'];
    if (delivered) return { receivedDocuments: { path, equals: true } };
    return {
      OR: [
        { receivedDocuments: { equals: Prisma.AnyNull } },
        { receivedDocuments: { path, equals: Prisma.AnyNull } },
        { receivedDocuments: { path, equals: false } },
      ],
    };
  }

  // 🔥 BUSCADOR ABAC (SE LE PASA EL USUARIO EN VEZ DE LA POLÍTICA)
  async findAll(query: QueryEnrollmentDto, user: AuthenticatedUser) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 10;
    const skip = (page - 1) * limit;

    const {
      search,
      academicYearId,
      classroomId,
      status,
      enrollmentType,
      level,
      shift,
      gender,
      physicalFolder,
      from,
      to,
    } = query;

    let statusFilter: any = undefined;
    if (status) statusFilter = { in: status.split(',') };

    // El CI se busca por índice ciego (con y sin expedición).
    const searchHashes = search ? this.encryptionService.ciSearchHashes(search) : [];

    const policyScope = this.getAbacScope(user); // 🔥 Generamos el scope aquí adentro

    const whereCondition: Prisma.EnrollmentWhereInput = {
      AND: [
        policyScope,
        {
          ...(academicYearId && { academicYearId }),
          ...(statusFilter && { status: statusFilter }),
          ...(enrollmentType && { enrollmentType }),
          ...(classroomId && { classroomId }),
          ...((level || shift) && {
            classroom: { ...(level && { level }), ...(shift && { shift }) },
          }),
          ...((from || to) && {
            date: {
              ...(from && { gte: new Date(from) }),
              ...(to && { lte: new Date(to) }),
            },
          }),
          ...(physicalFolder && this.physicalFolderWhere(physicalFolder === 'true')),
          ...((search || gender) && {
            student: {
              ...(gender && { gender }),
              ...(search && {
                OR: [
                  // «Mamani Arias», «Valentina Mamani»...: cada palabra en algún campo.
                  everyWordIn(search, (w) => [
                    { names: { contains: w, mode: 'insensitive' as const } },
                    { lastNamePaterno: { contains: w, mode: 'insensitive' as const } },
                    { lastNameMaterno: { contains: w, mode: 'insensitive' as const } },
                    { rudeCode: { contains: w, mode: 'insensitive' as const } },
                  ]) ?? {},
                  ...(searchHashes.length ? [{ ciHash: { in: searchHashes } }] : []),
                ],
              }),
            },
          }),
        },
      ],
    };

    const [total, rawData] = await Promise.all([
      this.prisma.enrollment.count({ where: whereCondition }),
      this.prisma.enrollment.findMany({
        where: whereCondition,
        skip,
        take: limit,
        orderBy: sortOrder(query.sort, ENROLLMENT_SORT, [{ date: 'desc' }]),
        include: {
          student: {
            select: {
              id: true,
              ci: true,
              rudeCode: true,
              names: true,
              lastNamePaterno: true,
              lastNameMaterno: true,
              gender: true,
              guardians: {
                include: {
                  guardian: {
                    include: {
                      user: {
                        include: {
                          sessions: {
                            where: { fcmToken: { not: null } },
                            select: { fcmToken: true },
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
          classroom: {
            select: { level: true, grade: true, section: true, shift: true },
          },
          academicYear: { select: { year: true, status: true } },
        },
      }),
    ]);

    // Privacidad: quien solo tiene alcance propio (docente) no recibe el CI del
    // estudiante ni los datos de contacto de los tutores.
    const perms = user.permissions ?? [];
    const seesSensitive =
      perms.includes(SystemPermissions.MANAGE_ALL) ||
      perms.includes(SystemPermissions.READ_ALL_ENROLLMENT);

    const data = rawData.map((enrollment) => {
      let hasApp = false,
        hasPhone = false;
      let targetPhone: string | null = null;

      if (enrollment.student.guardians) {
        enrollment.student.guardians.forEach((g) => {
          if (g.guardian.user?.sessions?.length) hasApp = true;
          if (g.guardian.phone) {
            hasPhone = true;
            targetPhone = this.encryptionService.decrypt(g.guardian.phone);
          }
        });
      }
      const { guardians: _guardians, ...studentClean } = enrollment.student;

      studentClean.ci = this.encryptionService.decrypt(studentClean.ci);

      return {
        ...enrollment,
        student: studentClean,
        contactStatus: {
          hasApp,
          hasPhone,
          targetPhone: seesSensitive ? targetPhone : null,
        },
      };
    });

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // 🔥 DETALLE COMPLETO (Recibe el user)
  async findOne(id: string, user: AuthenticatedUser) {
    const policyScope = this.getAbacScope(user);

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        id,
        AND: [policyScope],
      },
      include: {
        academicYear: true,
        classroom: true,
        rudeRecord: true,
        student: {
          include: {
            guardians: {
              include: {
                guardian: true,
              },
            },
          },
        },
      },
    });

    if (!enrollment) {
      throw new NotFoundException(
        `Inscripción no encontrada o no tienes permisos para ver a este estudiante.`,
      );
    }

    enrollment.student.ci = this.encryptionService.decrypt(
      enrollment.student.ci,
    );
    if (enrollment.rudeRecord) {
      enrollment.rudeRecord.street = this.encryptionService.decrypt(
        enrollment.rudeRecord.street,
      );
      enrollment.rudeRecord.cellphone = this.encryptionService.decrypt(
        enrollment.rudeRecord.cellphone,
      );
      enrollment.rudeRecord.phone = this.encryptionService.decrypt(
        enrollment.rudeRecord.phone,
      );
    }

    const siblingsMap = new Map();
    if (enrollment.student.guardians) {
      const guardianIds = enrollment.student.guardians.map(
        (sg) => sg.guardianId,
      );

      // Decrypt parent guardians
      enrollment.student.guardians.forEach((sg) => {
        sg.guardian.ci = this.encryptionService.decrypt(sg.guardian.ci);
        sg.guardian.phone = this.encryptionService.decrypt(sg.guardian.phone);
      });

      // Query sibling records in a single flat select
      const siblingRelations = await this.prisma.studentGuardian.findMany({
        where: {
          guardianId: { in: guardianIds },
          studentId: { not: enrollment.studentId },
        },
        include: {
          guardian: true,
          student: {
            include: {
              enrollments: {
                where: {
                  academicYear: { status: 'ACTIVE' },
                  status: 'INSCRITO',
                },
                include: { classroom: true },
              },
            },
          },
        },
      });

      siblingRelations.forEach((sr) => {
        const sibling = sr.student;
        const activeEnrollment = sibling.enrollments[0];
        siblingsMap.set(sibling.id, {
          id: sibling.id,
          names:
            `${sibling.names} ${sibling.lastNamePaterno} ${sibling.lastNameMaterno || ''}`.trim(),
          ci: sibling.ci
            ? this.encryptionService.decrypt(sibling.ci)
            : 'Sin CI',
          classroom: activeEnrollment
            ? `${activeEnrollment.classroom.grade} "${activeEnrollment.classroom.section}" - ${activeEnrollment.classroom.level}`
            : 'No inscrito este año',
          sharedTutor: `${sr.guardian.names} ${sr.guardian.lastNamePaterno}`,
        });
      });
    }

    // I. Código SIE para el RUDE impreso: sale de la configuración, no del código fuente.
    const institution = await this.prisma.institution.findFirst({
      select: { rueCode: true, name: true },
    });

    return {
      data: {
        ...enrollment,
        siblings: Array.from(siblingsMap.values()),
        institution,
      },
    };
  }

  // ==========================================
  // 🎓 FICHA PEDAGÓGICA (resumen útil para el docente)
  // ==========================================
  async getTeachingSummary(id: string, user: AuthenticatedUser) {
    const perms = user.permissions ?? [];
    const canAll =
      perms.includes(SystemPermissions.MANAGE_ALL) ||
      perms.includes(SystemPermissions.READ_ALL_ENROLLMENT) ||
      perms.includes(SystemPermissions.WRITE_ANY_ENROLLMENT);

    const enrollment = await this.prisma.enrollment.findFirst({
      where: { id, AND: [this.getAbacScope(user)] },
      select: {
        id: true,
        studentId: true,
        academicYearId: true,
        classroomId: true,
        rudeRecord: {
          select: { livesWith: true, transportType: true, nativeLanguage: true },
        },
      },
    });
    if (!enrollment) {
      throw new NotFoundException(
        'Estudiante no encontrado o no tienes permisos para verlo.',
      );
    }

    const year = await this.prisma.academicYear.findUnique({
      where: { id: enrollment.academicYearId },
      select: { id: true, year: true },
    });

    // ── Asistencia (solo tus clases si eres docente) ────────────────────
    let attendanceWhere: Prisma.AttendanceRecordWhereInput = {
      enrollmentId: id,
    };
    if (!canAll) {
      const slots = await this.prisma.scheduleSlot.findMany({
        where: { teacherId: user.userId, classroomId: enrollment.classroomId },
        select: { classPeriodId: true },
      });
      const myAssignments = await this.prisma.teacherAssignment.findMany({
        where: { teacherId: user.userId, classroomId: enrollment.classroomId },
        select: { id: true },
      });
      attendanceWhere = {
        enrollmentId: id,
        OR: [
          { teacherAssignmentId: { in: myAssignments.map((a) => a.id) } },
          { classPeriodId: { in: slots.map((s) => s.classPeriodId) } },
        ],
      };
    }
    const records = await this.prisma.attendanceRecord.findMany({
      where: attendanceWhere,
      select: {
        date: true,
        status: true,
        classPeriod: { select: { order: true } },
      },
      orderBy: { date: 'desc' },
    });
    // % de asistencia: por periodo. Conteos: por DÍA (regla única classifyDay).
    const periodCount = (st: string) =>
      records.filter((r) => r.status === st).length;
    const totalPeriods = records.length;
    const attendedPct = totalPeriods
      ? Math.round(
          ((periodCount('PRESENT') + periodCount('LATE') + periodCount('EXCUSED')) /
            totalPeriods) *
            100,
        )
      : null;

    const byDay = new Map<string, { status: string; order: number }[]>();
    for (const r of records) {
      const key = r.date.toISOString().slice(0, 10);
      const list = byDay.get(key) ?? [];
      list.push({ status: r.status, order: r.classPeriod?.order ?? 0 });
      byDay.set(key, list);
    }
    const dayStatus = new Map(
      Array.from(byDay.entries()).map(([k, recs]) => [k, classifyDay(recs)]),
    );
    const dayCounts = tallyDays(dayStatus.values());
    const present = dayCounts.PRESENT;
    const late = dayCounts.LATE;
    const absent = dayCounts.ABSENT; // falta del día
    const partial = dayCounts.PARTIAL + dayCounts.ESCAPE;
    const excused = dayCounts.EXCUSED;
    const totalRecords = byDay.size;
    const absentDates = Array.from(dayStatus.entries())
      .filter(([, st]) => st === 'ABSENT' || st === 'PARTIAL' || st === 'ESCAPE')
      .map(([k]) => k)
      .slice(0, 5);

    // ── Notas por materia y trimestre ───────────────────────────────────
    const grades = await this.prisma.grade.findMany({
      where: {
        enrollmentId: id,
        ...(canAll
          ? {}
          : { teacherAssignment: { teacherId: user.userId } }),
      },
      select: {
        finalScore: true,
        totalScore: true,
        trimester: { select: { id: true, name: true, startDate: true } },
        teacherAssignment: { select: { subject: { select: { name: true } } } },
      },
    });
    const bySubject = new Map<
      string,
      Record<string, number | null>
    >();
    const trimesterNames = new Map<string, { name: string; order: number }>();
    for (const g of grades) {
      const subject = g.teacherAssignment.subject.name;
      const tName = g.trimester.name.replace(/_/g, ' ');
      trimesterNames.set(g.trimester.id, {
        name: tName,
        order: new Date(g.trimester.startDate).getTime(),
      });
      const row = bySubject.get(subject) ?? {};
      row[g.trimester.id] = g.finalScore ?? g.totalScore ?? null;
      bySubject.set(subject, row);
    }
    const trimesters = [...trimesterNames.entries()]
      .sort((a, b) => a[1].order - b[1].order)
      .map(([tid, v]) => ({ id: tid, name: v.name }));
    const subjects = [...bySubject.entries()]
      .map(([subject, scores]) => ({ subject, scores }))
      .sort((a, b) => a.subject.localeCompare(b.subject));

    // Última nota conocida por materia → riesgo de reprobar (< 51)
    const atRisk = subjects
      .filter((s) => {
        const last = [...trimesters]
          .reverse()
          .map((t) => s.scores[t.id])
          .find((v) => typeof v === 'number');
        return typeof last === 'number' && last < 51;
      })
      .map((s) => s.subject);

    // ── Conducta ─────────────────────────────────────────────────────────
    const incidents = await this.prisma.disciplinaryRecord.findMany({
      where: { studentId: enrollment.studentId, academicYearId: enrollment.academicYearId },
      select: { faultType: true, title: true, incidentDate: true },
      orderBy: { incidentDate: 'desc' },
      take: 20,
    });
    const incidentCount = {
      LEVE: incidents.filter((i) => i.faultType === 'LEVE').length,
      GRAVE: incidents.filter((i) => i.faultType === 'GRAVE').length,
      MUY_GRAVE: incidents.filter((i) => i.faultType === 'MUY_GRAVE').length,
    };

    // ── Alertas para el docente ─────────────────────────────────────────
    const alerts: Array<{ level: 'WARNING' | 'CRITICAL'; text: string }> = [];
    if (atRisk.length) {
      alerts.push({
        level: 'CRITICAL',
        text: `Nota bajo 51 en: ${atRisk.join(', ')}.`,
      });
    }
    if (attendedPct !== null && totalRecords >= 5 && attendedPct < 85) {
      alerts.push({
        level: attendedPct < 70 ? 'CRITICAL' : 'WARNING',
        text: `Asistencia del ${attendedPct}% en ${canAll ? 'todas las clases' : 'tus clases'}.`,
      });
    }
    if (incidentCount.GRAVE + incidentCount.MUY_GRAVE > 0) {
      alerts.push({
        level: 'WARNING',
        text: `${incidentCount.GRAVE + incidentCount.MUY_GRAVE} falta(s) grave(s) registrada(s) este año.`,
      });
    }

    return {
      data: {
        year: year?.year ?? null,
        scope: canAll ? 'ALL' : 'OWN',
        context: enrollment.rudeRecord ?? null,
        attendance: {
          present,
          late,
          absent,
          partial,
          excused,
          total: totalRecords,
          attendedPct,
          lastAbsences: absentDates,
        },
        grades: { trimesters, subjects, atRisk },
        discipline: {
          count: incidentCount,
          recent: incidents.slice(0, 3).map((i) => ({
            faultType: i.faultType,
            title: i.title,
            date: i.incidentDate,
          })),
        },
        alerts,
      },
    };
  }

  // 🔥 KARDEX LIGERO (Recibe el user)
  async findKardex(id: string, user: AuthenticatedUser) {
    const policyScope = this.getAbacScope(user);

    const enrollment = await this.prisma.enrollment.findFirst({
      where: {
        id,
        AND: [policyScope],
      },
      select: {
        id: true,
        status: true,
        enrollmentType: true,
        classroomId: true,
        academicYear: { select: { year: true } },
        classroom: {
          select: { grade: true, section: true, level: true, shift: true },
        },
        rudeRecord: { select: { street: true, houseNumber: true, zone: true } },
        student: {
          select: {
            id: true,
            ci: true,
            expedition: true,
            rudeCode: true,
            names: true,
            lastNamePaterno: true,
            lastNameMaterno: true,
            gender: true,
            birthDate: true,
            guardians: {
              include: {
                guardian: {
                  select: {
                    ci: true,
                    names: true,
                    lastNamePaterno: true,
                    phone: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!enrollment) {
      throw new NotFoundException(
        `Kardex no encontrado o no tienes permisos para verlo.`,
      );
    }

    enrollment.student.ci = this.encryptionService.decrypt(
      enrollment.student.ci,
    );
    if (enrollment.rudeRecord) {
      enrollment.rudeRecord.street = this.encryptionService.decrypt(
        enrollment.rudeRecord.street,
      );
    }
    enrollment.student.guardians.forEach((g) => {
      g.guardian.ci = this.encryptionService.decrypt(g.guardian.ci);
      g.guardian.phone = this.encryptionService.decrypt(g.guardian.phone);
    });

    return { data: enrollment };
  }

  async update(id: string, dto: UpdateEnrollmentDto, actorUserId?: string) {
    const { status, rudeCode, receivedDocuments, classroomId } = dto;
    const statusReason = dto.statusReason?.trim() || null;

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id },
      include: { student: { include: { user: { select: { id: true, status: true } } } } },
    });

    if (!enrollment) throw new NotFoundException(`Inscripción no encontrada.`);

    const statusChanges = !!status && status !== enrollment.status;
    const leaving = statusChanges && WITHDRAWN_STATUSES.includes(status);
    const returning =
      statusChanges && WITHDRAWN_STATUSES.includes(enrollment.status) && SEAT_STATUSES.includes(status);

    if (status === 'INSCRITO') {
      const finalRudeCode = rudeCode || enrollment.student.rudeCode;
      if (enrollment.enrollmentType !== 'ANTIGUO' && !finalRudeCode) {
        throw new BadRequestException(
          `Operación denegada: Debe registrar el Código RUDE para finalizar inscripción.`,
        );
      }
    }
    if (leaving && !statusReason) {
      throw new BadRequestException('Indica el motivo del retiro o traslado.');
    }

    const movesClassroom = !!classroomId && classroomId !== enrollment.classroomId;

    return await this.prisma.$transaction(async (tx) => {
      const targetClassroomId = movesClassroom ? classroomId : enrollment.classroomId;

      // Cupo: al cambiar de curso o al volver de un retiro se ocupa un lugar en el curso de destino.
      if (movesClassroom || returning) {
        const [target] = await tx.$queryRaw<{ id: string; capacity: number; academic_year_id: string }[]>`
          SELECT id, capacity, academic_year_id FROM classrooms WHERE id = ${targetClassroomId} FOR UPDATE
        `;
        if (!target) throw new NotFoundException('El curso de destino no existe.');
        if (target.academic_year_id !== enrollment.academicYearId) {
          throw new BadRequestException('Solo puedes mover al estudiante a un curso de la misma gestión.');
        }
        const occupied = await tx.enrollment.count({
          where: { classroomId: targetClassroomId, status: { in: SEAT_STATUSES }, id: { not: id } },
        });
        if (occupied >= target.capacity) {
          throw new BadRequestException('El curso de destino ya no tiene cupos disponibles.');
        }
      }

      // Las notas pertenecen a las materias del curso actual: mover con notas las dejaría huérfanas.
      if (movesClassroom) {
        const [grades, scores] = await Promise.all([
          tx.grade.count({ where: { enrollmentId: id } }),
          tx.continuousAssessmentScore.count({ where: { enrollmentId: id } }),
        ]);
        if (grades + scores > 0) {
          throw new ConflictException(
            'El estudiante ya tiene notas en su curso actual. Para cambiarlo de curso primero deben anularse esas notas.',
          );
        }
      }

      const mergedDocuments = receivedDocuments
        ? {
            ...((enrollment.receivedDocuments as Record<string, boolean> | null) ?? {}),
            ...receivedDocuments,
          }
        : undefined;

      const updatedEnrollment = await tx.enrollment.update({
        where: { id },
        data: {
          ...(statusChanges && { status, statusReason, statusChangedAt: new Date() }),
          ...(mergedDocuments && { receivedDocuments: mergedDocuments }),
          ...(movesClassroom && { classroomId }),
        },
        include: { student: true, classroom: true },
      });

      if (rudeCode) {
        await tx.student.update({
          where: { id: enrollment.studentId },
          data: { rudeCode },
        });
        updatedEnrollment.student.rudeCode = rudeCode;
      }

      if (leaving) {
        await this.applyWithdrawalEffects(tx, enrollment.studentId, statusReason!, actorUserId);
      }
      if (returning && enrollment.student.user?.status === 'INACTIVE') {
        // Vuelve al colegio: se reactiva su cuenta; el carnet se emite de nuevo desde Identidad.
        await tx.user.update({ where: { id: enrollment.student.user.id }, data: { status: 'ACTIVE' } });
      }
      return updatedEnrollment;
    });
  }

  /**
   * Al retirar o trasladar: se anula el carnet (y queda en su historial), se cancelan los
   * pases de retiro vigentes y se desactiva la cuenta del estudiante cerrando sus sesiones.
   */
  private async applyWithdrawalEffects(
    tx: Prisma.TransactionClient,
    studentId: string,
    reason: string,
    actorUserId?: string,
  ) {
    const student = await tx.student.findUnique({
      where: { id: studentId },
      select: { hasActiveQr: true, qrTokenVersion: true, user: { select: { id: true } } },
    });
    if (!student) return;

    if (student.hasActiveQr) {
      await tx.student.update({
        where: { id: studentId },
        data: { hasActiveQr: false, qrTokenVersion: { increment: 1 } },
      });
      await tx.carnetIssue.create({
        data: {
          studentId,
          version: student.qrTokenVersion,
          reason: 'REVOCACION',
          note: `Retiro del colegio: ${reason}`.slice(0, 300),
          issuedById: actorUserId ?? null,
        },
      });
    }

    await tx.temporaryPickupPass.updateMany({
      where: { studentId, status: 'ACTIVE' },
      data: { status: 'CANCELLED' },
    });

    if (student.user) {
      await tx.user.update({ where: { id: student.user.id }, data: { status: 'INACTIVE' } });
      await tx.userSession.deleteMany({ where: { userId: student.user.id } });
    }
  }

  /**
   * Borra una inscripción creada por error. Solo si sigue en trámite o fue rechazada y no
   * tiene historial; para quien ya asistió se usa "Dar de baja" (conserva el historial).
   */
  async remove(id: string) {
    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id },
      select: {
        id: true,
        status: true,
        _count: {
          select: {
            grades: true,
            attendanceRecords: true,
            continuousAssessmentScores: true,
            attendanceJustifications: true,
            annualSubjectSummaries: true,
            observations: true,
          },
        },
      },
    });
    if (!enrollment) throw new NotFoundException('Inscripción no encontrada.');

    if (!DELETABLE_STATUSES.includes(enrollment.status)) {
      throw new ConflictException(
        'Solo se pueden borrar inscripciones en trámite o rechazadas. Para un estudiante que ya cursa, usa "Dar de baja".',
      );
    }
    const history = Object.values(enrollment._count).reduce((a, b) => a + b, 0);
    if (history > 0) {
      throw new ConflictException(
        'Esta inscripción ya tiene notas, asistencia u observaciones registradas; no se puede borrar. Usa "Dar de baja".',
      );
    }

    await this.prisma.enrollment.delete({ where: { id } });
    return { message: 'Inscripción eliminada.' };
  }

}
