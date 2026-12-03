import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  Logger,
  Inject,
} from "@nestjs/common";

import { CACHE_MANAGER } from "@nestjs/cache-manager";

import type { Cache } from "cache-manager";

import { EventEmitter2 } from "@nestjs/event-emitter";

import { PrismaService } from "../prisma/prisma.service";

import { CreateAcademicYearDto } from "./dto/create-academic-year.dto";

import { UpdateAcademicYearDto } from "./dto/update-academic-year.dto";

import { CloneStructureDto } from "./dto/clone-structure.dto";

import { TrimestersService } from "../trimesters/trimesters.service";

import { PaginationDto } from "../common/dto/pagination.dto";

import { AcademicStatus } from "../../prisma/generated/client";
import { directorNameFor } from "./director-snapshot";

@Injectable()
export class AcademicYearsService {
  private readonly logger = new Logger(AcademicYearsService.name);

  private readonly CURRENT_ACTIVE_CACHE_KEY = "academic-year:current-active";

  constructor(
    private readonly prisma: PrismaService,

    private readonly trimestersService: TrimestersService,

    private readonly eventEmitter: EventEmitter2,

    @Inject(CACHE_MANAGER)
    private readonly cacheManager: Cache,
  ) {}

  // ======================================================
  // INTERNAL RULES & CONCURRENCY LOCKS
  // ======================================================

  /**
   * 🔒 Bloqueo transaccional de asesoría a nivel de PostgreSQL.
   * Garantiza exclusión mutua estricta en operaciones concurrentes sobre el estado de las gestiones.
   */
  private async acquireConcurrencyLock(tx: any) {
    try {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('uecg_academic_year_status_lock'))`;
    } catch {
      // Si el motor de pruebas no soporta advisory locks de Postgres, continúa sin bloquear
    }
  }

  /**
   * 🛡️ Guardia de Integridad para Clausura de Gestión Escolar.
   * Impide cerrar un año si existen trimestres abiertos o rectificaciones de notas pendientes.
   */
  private async validateCanCloseAcademicYear(tx: any, academicYearId: string) {
    const trimesters = await tx.trimester.findMany({
      where: { academicYearId },
    });

    if (!trimesters || trimesters.length === 0) {
      throw new BadRequestException(
        "No se puede clausurar la gestión académica porque no tiene trimestres configurados.",
      );
    }

    const openTrimesters = trimesters.filter((t: any) => t.isOpen);
    if (openTrimesters.length > 0) {
      const openNames = openTrimesters.map((t: any) => t.name).join(", ");
      throw new ConflictException(
        `No se puede clausurar la gestión académica porque los siguientes trimestres siguen abiertos: ${openNames}. Proceda al cierre formal de todos los trimestres antes de clausurar el año lectivo.`,
      );
    }

    const pendingDataUpdates = await tx.dataUpdateRequest.count({
      where: {
        status: "PENDING",
        enrollment: {
          academicYearId,
        },
      },
    });

    if (pendingDataUpdates > 0) {
      throw new ConflictException(
        `No se puede clausurar la gestión escolar porque existen ${pendingDataUpdates} solicitud(es) de rectificación de datos pendientes de resolución en Secretaría.`,
      );
    }
  }

  private async deactivateOtherActiveYears(tx: any, excludeId?: string) {
    // Activar una gestión clausura la anterior: debe cumplir las mismas
    // condiciones que un cierre manual (trimestres cerrados, sin trámites).
    const others = await tx.academicYear.findMany({
      where: {
        status: AcademicStatus.ACTIVE,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      select: { id: true, year: true },
    });
    for (const other of others) {
      try {
        await this.validateCanCloseAcademicYear(tx, other.id);
      } catch (e) {
        const reason = e instanceof Error ? e.message : String(e);
        throw new ConflictException(
          `Para activar esta gestión primero debe poder clausurarse la gestión activa ${other.year}. ${reason}`,
        );
      }
    }

    await tx.academicYear.updateMany({
      where: {
        status: AcademicStatus.ACTIVE,

        ...(excludeId
          ? {
              id: {
                not: excludeId,
              },
            }
          : {}),
      },

      data: {
        status: AcademicStatus.CLOSED,
        // Sus planillas seguirán firmadas por quien la cerró aunque cambie el titular.
        directorName: await this.currentDirectorName(tx),
      },
    });
  }

  private async currentDirectorName(tx: any): Promise<string | null> {
    const institution = await tx.institution.findFirst({
      select: { director: { select: { fullName: true } } },
    });
    return directorNameFor(null, institution?.director?.fullName);
  }

  // ======================================================
  // CACHE INVALIDATION
  // ======================================================

  private async invalidateCurrentAcademicYearCache() {
    await this.cacheManager.del(this.CURRENT_ACTIVE_CACHE_KEY);

    this.logger.log("🧹 Cache invalidado: Current Academic Year");
  }

  // ======================================================
  // CREATE
  // ======================================================

  async create(data: CreateAcademicYearDto) {
    const existingYear = await this.prisma.academicYear.findUnique({
      where: {
        year: data.year,
      },
    });

    if (existingYear) {
      throw new ConflictException(
        `La gestión ${data.year} ya está registrada.`,
      );
    }

    if (data.startDate >= data.endDate) {
      throw new BadRequestException(
        "La fecha de inicio debe ser menor a la fecha de fin.",
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // 🔒 Bloqueo transaccional contra condiciones de carrera concurrentes
      await this.acquireConcurrencyLock(tx);

      // ======================================================
      // ONLY ONE ACTIVE YEAR
      // ======================================================

      if (data.status === AcademicStatus.ACTIVE) {
        await this.deactivateOtherActiveYears(tx);
      }

      // ======================================================
      // CREATE YEAR
      // ======================================================

      const newYear = await tx.academicYear.create({
        data,
      });

      // ======================================================
      // DEFAULT TRIMESTERS
      // ======================================================

      await this.trimestersService.createDefaultTrimesters(
        newYear.id,
        data.startDate,
        data.endDate,
        tx,
      );

      return newYear;
    });

    // ======================================================
    // CACHE INVALIDATION
    // ======================================================

    await this.invalidateCurrentAcademicYearCache();

    // ======================================================
    // EVENTS
    // ======================================================

    this.eventEmitter.emit("academic-year.created", {
      academicYearId: result.id,

      year: result.year,
    });

    this.logger.log(`📚 Gestión académica creada: ${result.year}`);

    return result;
  }

  // ======================================================
  // FIND ALL
  // ======================================================

  async findAll(query: PaginationDto) {
    const { page = 1, limit = 10, search, sort } = query;

    const skip = (page - 1) * limit;

    const whereCondition: any = search
      ? {
          name: {
            contains: search,

            mode: "insensitive",
          },
        }
      : {};

    let orderBy = {};

    if (sort) {
      const isDesc = sort.startsWith("-");

      const field = isDesc ? sort.substring(1) : sort;

      orderBy = {
        [field]: isDesc ? "desc" : "asc",
      };
    } else {
      orderBy = {
        year: "desc",
      };
    }

    const [total, data] = await Promise.all([
      this.prisma.academicYear.count({
        where: whereCondition,
      }),

      this.prisma.academicYear.findMany({
        where: whereCondition,

        skip,

        take: limit,

        orderBy,

        include: {
          _count: {
            select: {
              classrooms: true,
            },
          },
        },
      }),
    ]);

    return {
      data,

      meta: {
        page,

        limit,

        total,

        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ======================================================
  // FIND ONE
  // ======================================================

  async findOne(id: string) {
    const academicYear = await this.prisma.academicYear.findUnique({
      where: { id },

      include: {
        trimesters: {
          orderBy: {
            name: "asc",
          },
        },

        _count: {
          select: {
            classrooms: true,
          },
        },
      },
    });

    if (!academicYear) {
      throw new NotFoundException("Gestión académica no encontrada");
    }

    return academicYear;
  }

  // ======================================================
  // CURRENT ACTIVE
  // ======================================================

  async findCurrentActive() {
    // ======================================================
    // CACHE HIT
    // ======================================================

    const cached = await this.cacheManager.get(this.CURRENT_ACTIVE_CACHE_KEY);

    if (cached) {
      this.logger.log("⚡ Current Academic Year desde cache");

      return cached;
    }

    // ======================================================
    // DB QUERY
    // ======================================================

    const current = await this.prisma.academicYear.findFirst({
      where: {
        status: AcademicStatus.ACTIVE,
      },

      include: {
        trimesters: {
          orderBy: {
            name: "asc",
          },
        },
      },
    });

    // ======================================================
    // CACHE STORE
    // ======================================================

    if (current) {
      await this.cacheManager.set(
        this.CURRENT_ACTIVE_CACHE_KEY,
        current,
        60 * 5,
      );
    }

    return current;
  }

  // ======================================================
  // UPDATE
  // ======================================================

  async update(id: string, input: UpdateAcademicYearDto) {
    // El modo de calificación es inmutable: se descarta aunque llegue en el cuerpo.
    const { gradingMode: _ignored, ...data } = input as UpdateAcademicYearDto & {
      gradingMode?: unknown;
    };
    const updatedYear = await this.prisma.$transaction(async (tx) => {
      // 🔒 Bloqueo transaccional contra condiciones de carrera concurrentes
      await this.acquireConcurrencyLock(tx);

      const currentYear = await tx.academicYear.findUnique({
        where: { id },
        include: {
          trimesters: true,
        },
      });

      if (!currentYear) {
        throw new NotFoundException("Gestión académica no encontrada");
      }

      // 🛡️ GUARDIA DE INTEGRIDAD: Validar si se está clausurando la gestión escolar
      if (
        data.status === AcademicStatus.CLOSED &&
        currentYear.status !== AcademicStatus.CLOSED
      ) {
        await this.validateCanCloseAcademicYear(tx, id);
      }

      // Normalización de fechas a día calendario (Date-only YYYY-MM-DD)
      const toDateOnlyStr = (d: Date | string) =>
        new Date(d).toISOString().slice(0, 10);

      const effectiveStart = data.startDate
        ? new Date(data.startDate)
        : currentYear.startDate;
      const effectiveEnd = data.endDate
        ? new Date(data.endDate)
        : currentYear.endDate;

      const effectiveStartStr = toDateOnlyStr(effectiveStart);
      const effectiveEndStr = toDateOnlyStr(effectiveEnd);

      if (effectiveStartStr >= effectiveEndStr) {
        throw new BadRequestException(
          "La fecha de inicio debe ser menor a la fecha de fin.",
        );
      }

      // Solo validar fronteras con los trimestres si las fechas de la gestión cambiaron efectivamente
      const currentStartStr = toDateOnlyStr(currentYear.startDate);
      const currentEndStr = toDateOnlyStr(currentYear.endDate);
      const datesChanged =
        effectiveStartStr !== currentStartStr ||
        effectiveEndStr !== currentEndStr;

      if (datesChanged && currentYear.trimesters && currentYear.trimesters.length > 0) {
        for (const trim of currentYear.trimesters) {
          const trimStartStr = toDateOnlyStr(trim.startDate);
          const trimEndStr = toDateOnlyStr(trim.endDate);
          if (trimStartStr < effectiveStartStr || trimEndStr > effectiveEndStr) {
            throw new BadRequestException(
              `No se puede actualizar el rango: el trimestre ${trim.name} (${trimStartStr} - ${trimEndStr}) quedaría fuera de los límites de la gestión (${effectiveStartStr} - ${effectiveEndStr}).`,
            );
          }
        }
      }

      if (data.year) {
        const existingYear = await tx.academicYear.findUnique({
          where: {
            year: data.year,
          },
        });

        if (existingYear && existingYear.id !== id) {
          throw new ConflictException(`La gestión ${data.year} ya existe.`);
        }
      }

      // ======================================================
      // ONLY ONE ACTIVE YEAR
      // ======================================================

      if (
        data.status === AcademicStatus.ACTIVE &&
        currentYear.status !== AcademicStatus.ACTIVE
      ) {
        await this.deactivateOtherActiveYears(tx, id);
      }

      const closing =
        data.status === AcademicStatus.CLOSED &&
        currentYear.status !== AcademicStatus.CLOSED;

      return tx.academicYear.update({
        where: { id },

        data: closing
          ? { ...data, directorName: await this.currentDirectorName(tx) }
          : data,
      });
    });

    // ======================================================
    // CACHE INVALIDATION
    // ======================================================

    await this.invalidateCurrentAcademicYearCache();

    // ======================================================
    // EVENTS
    // ======================================================

    this.eventEmitter.emit("academic-year.updated", {
      academicYearId: updatedYear.id,

      year: updatedYear.year,
    });

    this.logger.log(`✏️ Gestión académica actualizada: ${updatedYear.year}`);

    return updatedYear;
  }

  // ======================================================
  // REMOVE
  // ======================================================

  async remove(id: string) {
    const year = await this.findOne(id);

    await this.prisma.$transaction(async (tx) => {
      // 🔒 Bloqueo transaccional contra condiciones de carrera concurrentes
      await this.acquireConcurrencyLock(tx);

      const classroomsCount = await tx.classroom.count({
        where: {
          academicYearId: id,
        },
      });

      if (classroomsCount > 0) {
        throw new ConflictException(
          "No se puede eliminar la gestión porque tiene cursos y paralelos asignados. Cámbiela a estado CLOSED.",
        );
      }

      const enrollmentsCount = await tx.enrollment.count({
        where: {
          academicYearId: id,
        },
      });

      if (enrollmentsCount > 0) {
        throw new ConflictException(
          "No se puede eliminar la gestión porque tiene inscripciones registradas. Cámbiela a estado CLOSED.",
        );
      }

      await tx.trimester.deleteMany({
        where: {
          academicYearId: id,
        },
      });

      await tx.academicYear.delete({
        where: { id },
      });
    });

    // ======================================================
    // CACHE INVALIDATION
    // ======================================================

    await this.invalidateCurrentAcademicYearCache();

    // ======================================================
    // EVENTS
    // ======================================================

    this.eventEmitter.emit("academic-year.deleted", {
      academicYearId: id,

      year: year.year,
    });

    this.logger.log(`🗑️ Gestión académica eliminada: ${year.year}`);

    return {
      message: `Gestión ${year.year} eliminada correctamente.`,
    };
  }

  // ======================================================
  // READINESS DIAGNOSTIC (SETUP WIZARD)
  // ======================================================

  /**
   * Avance de la puesta en marcha de una gestión, en el orden en que la
   * directora debe hacerlo (cada paso necesita los anteriores):
   * gestión → materias → periodos → cursos → docentes → carga horaria →
   * horarios → inscripciones → activar la gestión y abrir el 1er trimestre.
   *
   * La gestión se prepara en planificación; activarla es el último paso.
   */
  async getReadiness(academicYearId?: string) {
    const include = { trimesters: { orderBy: { order: "asc" as const } } };
    const targetYear = academicYearId
      ? await this.prisma.academicYear.findUnique({ where: { id: academicYearId }, include })
      : ((await this.prisma.academicYear.findFirst({ where: { status: AcademicStatus.ACTIVE }, include })) ??
        (await this.prisma.academicYear.findFirst({
          where: { status: AcademicStatus.PLANNING },
          orderBy: { year: "desc" },
          include,
        })));

    const yearId = targetYear?.id ?? "00000000-0000-0000-0000-000000000000";
    const [
      subjectsCount,
      spacesCount,
      periodsCount,
      teachersCount,
      classroomsCount,
      assignmentsCount,
      slotsCount,
      enrollmentsCount,
    ] = await Promise.all([
      this.prisma.subject.count(),
      this.prisma.physicalSpace.count(),
      this.prisma.classPeriod.count(),
      this.prisma.user.count({ where: { role: { name: "DOCENTE" }, status: "ACTIVE" } }),
      this.prisma.classroom.count({ where: { academicYearId: yearId } }),
      this.prisma.teacherAssignment.count({ where: { classroom: { academicYearId: yearId } } }),
      this.prisma.scheduleSlot.count({ where: { academicYearId: yearId } }),
      this.prisma.enrollment.count({ where: { academicYearId: yearId } }),
    ]);

    const trimestersCount = targetYear?.trimesters?.length ?? 0;
    const isActive = targetYear?.status === AcademicStatus.ACTIVE;
    const trimesters = targetYear?.trimesters ?? [];
    const isFirstTrimesterOpen = Boolean(trimesters[0]?.isOpen);
    // Las clases ya empezaron si hay un trimestre abierto o si el 1er trimestre
    // terminó por fecha: a mitad de año el 1er trimestre cerrado es lo normal.
    const anyTrimesterOpen = trimesters.some((t) => t.isOpen);
    const firstTrimesterEnded = Boolean(trimesters[0] && new Date(trimesters[0].endDate) < new Date());
    const classesStarted = anyTrimesterOpen || firstTrimesterEnded;
    const level = (done: boolean, started: boolean) =>
      done ? "COMPLETED" : started ? "IN_PROGRESS" : "PENDING";

    const steps = [
      {
        id: "academic_year",
        title: "Ciclo Lectivo y Trimestres",
        description: "Crear la gestión escolar con sus fechas y sus 3 trimestres (puede quedar en planificación).",
        status: !targetYear ? "PENDING" : level(trimestersCount >= 3, true),
        progressLabel: targetYear
          ? `Gestión ${targetYear.year} · ${trimestersCount} trimestres · ${targetYear.status === "ACTIVE" ? "activa" : targetYear.status === "PLANNING" ? "en planificación" : "cerrada"}`
          : "Sin gestión creada",
        actionUrl: "/academic-years",
        actionLabel: targetYear ? "Ver Gestión" : "Crear Gestión",
      },
      {
        id: "catalog_spaces",
        title: "Catálogo de Materias",
        description: "Registrar las materias del currículo (los ambientes físicos son opcionales).",
        status: level(subjectsCount > 0, spacesCount > 0),
        progressLabel: `${subjectsCount} materias · ${spacesCount} ambientes físicos`,
        actionUrl: "/subjects",
        actionLabel: "Gestionar Materias",
      },
      {
        id: "class_periods",
        title: "Periodos de Clase",
        description: "Definir el campanario: horas de inicio y fin de cada periodo y los recreos.",
        status: level(periodsCount > 0, false),
        progressLabel: `${periodsCount} periodos definidos`,
        actionUrl: "/settings",
        actionLabel: "Definir Periodos",
      },
      {
        id: "classrooms",
        title: "Cursos y Paralelos",
        description: "Definir los cursos de Primaria y Secundaria de esta gestión.",
        status: level(classroomsCount >= 4, classroomsCount > 0),
        progressLabel: `${classroomsCount} cursos/paralelos`,
        actionUrl: "/classrooms",
        actionLabel: "Gestionar Cursos",
      },
      {
        id: "staff",
        title: "Plantel Docente",
        description: "Crear las cuentas de los profesores para poder asignarles materias.",
        status: level(teachersCount > 0, false),
        progressLabel: `${teachersCount} docentes con cuenta activa`,
        actionUrl: "/users",
        actionLabel: "Registrar Docentes",
      },
      {
        id: "teacher_assignments",
        title: "Carga Horaria Docente",
        description: "Asignar profesores a cada materia de cada curso.",
        status: level(classroomsCount > 0 && assignmentsCount >= classroomsCount * 2, assignmentsCount > 0),
        progressLabel: `${assignmentsCount} asignaciones docentes`,
        actionUrl: "/teacher-assignments",
        actionLabel: "Asignar Docentes",
      },
      {
        id: "timetables",
        title: "Horarios Semanales",
        description: "Completar la grilla de horarios semanales por curso.",
        status: level(classroomsCount > 0 && slotsCount >= classroomsCount * 4, slotsCount > 0),
        progressLabel: `${slotsCount} bloques de horario`,
        actionUrl: "/timetables",
        actionLabel: "Armar Horarios",
      },
      {
        id: "enrollments",
        title: "Matriculación de Estudiantes",
        description: "Inscribir estudiantes en sus respectivos cursos.",
        status: level(enrollmentsCount >= 10, enrollmentsCount > 0),
        progressLabel: `${enrollmentsCount} estudiantes inscritos`,
        actionUrl: "/enrollments",
        actionLabel: "Inscribir Alumnos",
      },
      {
        id: "first_trimester",
        title: "Activar la Gestión y Abrir el 1er Trimestre",
        description: "Al empezar las clases: activar la gestión y abrir el 1er trimestre para notas y asistencia.",
        status: level(isActive && classesStarted, isActive),
        progressLabel: !isActive
          ? "Gestión aún no activada"
          : isFirstTrimesterOpen
            ? "Gestión activa · 1er trimestre abierto"
            : classesStarted
              ? "Gestión activa · clases en curso"
              : "Gestión activa · 1er trimestre cerrado",
        actionUrl: "/academic-years",
        actionLabel: !isActive ? "Activar Gestión" : classesStarted ? "Ver Trimestres" : "Abrir 1er Trimestre",
      },
    ].map((s, i) => ({ ...s, stepNumber: i + 1 }));

    const completedSteps = steps.filter((s) => s.status === "COMPLETED").length;
    return {
      academicYear: targetYear
        ? { id: targetYear.id, year: targetYear.year, status: targetYear.status }
        : null,
      percentage: Math.round((completedSteps / steps.length) * 100),
      completedSteps,
      totalSteps: steps.length,
      steps,
    };
  }

  // ======================================================
  // CHECK CAN CLOSE INTEGRITY PRE-CHECK
  // ======================================================

  async checkCanClose(academicYearId: string) {
    const year = await this.findOne(academicYearId);
    if (!year) {
      throw new NotFoundException(
        `Gestión escolar con ID ${academicYearId} no encontrada.`,
      );
    }

    const trimesters = await this.prisma.trimester.findMany({
      where: { academicYearId },
      orderBy: { name: "asc" },
    });

    const openTrimesters = trimesters
      .filter((t) => t.isOpen)
      .map((t) => t.name);

    const pendingDataUpdates = await this.prisma.dataUpdateRequest.count({
      where: {
        status: "PENDING",
        enrollment: {
          academicYearId,
        },
      },
    });

    const reasons: string[] = [];
    if (trimesters.length === 0) {
      reasons.push("No existen trimestres configurados.");
    }
    if (openTrimesters.length > 0) {
      reasons.push(`Trimestres aún abiertos: ${openTrimesters.join(", ")}`);
    }
    if (pendingDataUpdates > 0) {
      reasons.push(
        `Existen ${pendingDataUpdates} solicitud(es) de rectificación de datos pendientes de aprobación en Secretaría.`,
      );
    }

    return {
      canClose: reasons.length === 0,
      academicYear: {
        id: year.id,
        year: year.year,
        status: year.status,
      },
      openTrimesters,
      pendingDataUpdatesCount: pendingDataUpdates,
      reasons,
    };
  }

  // ======================================================
  // ATOMIC STRUCTURE CLONING (ROLL-FORWARD)
  // ======================================================

  async cloneStructure(targetYearId: string, dto: CloneStructureDto) {
    const { sourceYearId, cloneAssignments = true, cloneBaseRooms = true } = dto;

    if (targetYearId === sourceYearId) {
      throw new BadRequestException(
        "La gestión origen y la gestión destino no pueden ser la misma.",
      );
    }

    const [targetYear, sourceYear] = await Promise.all([
      this.prisma.academicYear.findUnique({
        where: { id: targetYearId },
      }),
      this.prisma.academicYear.findUnique({
        where: { id: sourceYearId },
        include: {
          classrooms: {
            include: {
              subjectAssignments: true,
            },
          },
        },
      }),
    ]);

    if (!targetYear) {
      throw new NotFoundException(
        `Gestión destino con ID ${targetYearId} no encontrada.`,
      );
    }
    if (!sourceYear) {
      throw new NotFoundException(
        `Gestión origen con ID ${sourceYearId} no encontrada.`,
      );
    }

    if (targetYear.status === AcademicStatus.CLOSED) {
      throw new ConflictException(
        "No se puede clonar estructura en una gestión escolar que se encuentra clausurada (CLOSED).",
      );
    }

    if (!sourceYear.classrooms || sourceYear.classrooms.length === 0) {
      throw new BadRequestException(
        `La gestión origen ${sourceYear.year} no tiene cursos ni aulas registradas para clonar.`,
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      // 🔒 Bloqueo transaccional contra concurrencia
      await this.acquireConcurrencyLock(tx);

      const existingTargetClassrooms = await tx.classroom.findMany({
        where: { academicYearId: targetYearId },
      });

      const existingKeys = new Set(
        existingTargetClassrooms.map(
          (c) => `${c.level}-${c.grade}-${c.section}-${c.shift}`,
        ),
      );

      let clonedClassroomsCount = 0;
      let clonedAssignmentsCount = 0;

      for (const sourceClassroom of sourceYear.classrooms) {
        const key = `${sourceClassroom.level}-${sourceClassroom.grade}-${sourceClassroom.section}-${sourceClassroom.shift}`;

        let targetClassroomId: string;

        if (existingKeys.has(key)) {
          const found = existingTargetClassrooms.find(
            (c) =>
              `${c.level}-${c.grade}-${c.section}-${c.shift}` === key,
          );
          targetClassroomId = found!.id;
        } else {
          const newClassroom = await tx.classroom.create({
            data: {
              academicYearId: targetYearId,
              level: sourceClassroom.level,
              grade: sourceClassroom.grade,
              section: sourceClassroom.section,
              shift: sourceClassroom.shift,
              capacity: sourceClassroom.capacity,
              baseRoomId: cloneBaseRooms ? sourceClassroom.baseRoomId : null,
              advisorId: null,
            },
          });
          targetClassroomId = newClassroom.id;
          clonedClassroomsCount++;
        }

        if (cloneAssignments && sourceClassroom.subjectAssignments.length > 0) {
          const existingAssignments = await tx.teacherAssignment.findMany({
            where: { classroomId: targetClassroomId },
          });
          const existingSubjectTeacherKeys = new Set(
            existingAssignments.map((a) => `${a.subjectId}-${a.teacherId}`),
          );

          for (const sa of sourceClassroom.subjectAssignments) {
            const assignmentKey = `${sa.subjectId}-${sa.teacherId}`;
            if (!existingSubjectTeacherKeys.has(assignmentKey)) {
              await tx.teacherAssignment.create({
                data: {
                  classroomId: targetClassroomId,
                  subjectId: sa.subjectId,
                  teacherId: sa.teacherId,
                },
              });
              clonedAssignmentsCount++;
            }
          }
        }
      }

      return {
        clonedClassroomsCount,
        clonedAssignmentsCount,
      };
    });

    await this.invalidateCurrentAcademicYearCache();

    this.eventEmitter.emit("academic-year.updated", {
      academicYearId: targetYearId,
      year: targetYear.year,
      clonedFrom: sourceYear.year,
    });

    this.logger.log(
      `🔄 Estructura clonada de ${sourceYear.year} a ${targetYear.year}: ${result.clonedClassroomsCount} aulas, ${result.clonedAssignmentsCount} asignaciones.`,
    );

    return {
      message: `Estructura de cursos y carga horaria clonada exitosamente desde la gestión ${sourceYear.year} a ${targetYear.year}.`,
      sourceYear: sourceYear.year,
      targetYear: targetYear.year,
      ...result,
    };
  }
}
