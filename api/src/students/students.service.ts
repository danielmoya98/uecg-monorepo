import { SEAT_STATUSES } from '../enrollments/enrollment-rules';
import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFullRudeDto } from './dto/create-student.dto';
import { EnrollmentStatus } from '../../prisma/generated/client';
import {
  IMPORT_STATUSES,
  normalizeRudeCode,
  parseBirthDate,
  parseEnrollmentType,
  parseGender,
  parseRelationship,
  resolveImportStatus,
  sameStudentName,
} from './excel-row';
import {
  columnSamples,
  mapRow,
  parseMapping,
  readHeaders,
  readRows,
  rowProblems,
  suggestMapping,
} from './excel-import';
import { EncryptionService } from '../common/services/encryption.service'; // 🔥 IMPORTADO

/** Filas que devuelve la revisión previa (los totales cuentan todas). */
const PREVIEW_ROWS = 500;

@Injectable()
export class StudentsService {
  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService, // 🔥 INYECTADO
  ) {}

  async registerFullRude(data: CreateFullRudeDto) {
    return await this.prisma.$transaction(async (tx) => {
      // 1. BLOQUEO DE FILA PARA EVITAR CONDICIÓN DE CARRERA
      const classroomLock = await tx.$queryRaw<any[]>`
        SELECT c.id, c.capacity, c.grade, c.section, c.academic_year_id, y.status AS year_status, y.year
        FROM classrooms c JOIN academic_years y ON y.id = c.academic_year_id
        WHERE c.id = ${data.classroomId} FOR UPDATE OF c
      `;

      if (!classroomLock || classroomLock.length === 0) {
        throw new BadRequestException('El curso no existe');
      }
      const classroom = classroomLock[0];
      // Se puede inscribir en la gestión activa o en la siguiente (en
      // planificación, durante el cierre), nunca en una cerrada ni con un
      // curso de otra gestión.
      if (classroom.academic_year_id !== data.academicYearId) {
        throw new BadRequestException('El curso elegido no pertenece a la gestión de la inscripción.');
      }
      if (classroom.year_status === 'CLOSED') {
        throw new BadRequestException(`La gestión ${classroom.year} está cerrada: no admite inscripciones.`);
      }

      const occupiedSeats = await tx.enrollment.count({
        where: {
          classroomId: data.classroomId,
          status: {
            in: [
              EnrollmentStatus.INSCRITO,
              EnrollmentStatus.REVISION_SIE,
              EnrollmentStatus.OBSERVADO,
            ],
          },
        },
      });

      if (occupiedSeats >= classroom.capacity) {
        throw new ConflictException(
          `El paralelo ${classroom.grade} "${classroom.section}" ha alcanzado su límite máximo de ${classroom.capacity} cupos.`,
        );
      }

      // 2. CREAR O BUSCAR AL ESTUDIANTE (BÚSQUEDA SEGURA)
      let student;
      if (data.ci && data.ci.trim() !== '') {
        const studentCiHash = this.encryptionService.generateCiIndex(
          data.ci,
        ) as string;
        student = await tx.student.findUnique({
          where: { ciHash: studentCiHash },
        });
      }

      // Datos del RUDE (sección II). Son los mismos al crear y al reinscribir:
      // en una reinscripción la secretaria corrige el expediente existente.
      const studentFields = {
        complement: data.complement,
        expedition: data.expedition,
        documentType: data.documentType,
        names: data.names,
        lastNamePaterno: data.lastNamePaterno,
        lastNameMaterno: data.lastNameMaterno,
        birthDate: new Date(data.birthDate),
        gender: data.gender,
        birthCountry: data.birthCountry,
        birthDepartment: data.birthDepartment,
        birthProvince: data.birthProvince,
        birthLocality: data.birthLocality,

        // Los certificados quedan listos para Fase 2 estricta si decides encriptarlos aquí
        certOficialia: data.certOficialia,
        certLibro: data.certLibro,
        certPartida: data.certPartida,
        certFolio: data.certFolio,

        hasDisability: data.hasDisability ?? false,
        disabilityRegistry: data.disabilityRegistry,
        disabilityCode: data.disabilityCode,
        disabilityType: data.disabilityType,
        disabilityDegree: data.disabilityDegree,
        disabilityOrigin: data.disabilityOrigin,
        hasAutism: data.hasAutism ?? false,
        autismType: data.autismType,
        learningDisabilityStatus: data.learningDisabilityStatus,
        learningDisabilityTypes: data.learningDisabilityTypes || [],
        learningSupportLocation: data.learningSupportLocation || [],
        learningSupportOther: data.learningSupportOther,
        hasExtraordinaryTalent: data.hasExtraordinaryTalent ?? false,
        talentType: data.talentType,
        talentSpecifics: data.talentSpecifics || [],
        talentIQ: data.talentIQ,
        talentModality: data.talentModality || [],
      };

      if (!student) {
        student = await tx.student.create({
          data: {
            // 🔥 Guardamos encriptado y con Hash
            ciHash: data.ci
              ? this.encryptionService.generateCiIndex(data.ci)
              : undefined,
            ci: data.ci ? this.encryptionService.encrypt(data.ci) : undefined,
            ...studentFields,
            rudeCode: data.rudeCode,
          },
        });
      } else {
        student = await tx.student.update({
          where: { id: student.id },
          data: {
            // El formulario llega en blanco: lo no escrito no borra lo que ya había.
            ...withoutBlanks(studentFields),
            rudeCode: data.rudeCode || student.rudeCode,
          },
        });
      }

      // 3. VALIDAR DUPLICIDAD EN LA GESTIÓN
      const existingEnrollment = await tx.enrollment.findUnique({
        where: {
          studentId_academicYearId: {
            studentId: student.id,
            academicYearId: data.academicYearId,
          },
        },
      });

      if (existingEnrollment) {
        throw new ConflictException(
          'Este estudiante ya se encuentra inscrito en la gestión actual.',
        );
      }

      // 4. CREAR A LOS TUTORES (BÚSQUEDA SEGURA)
      for (const guardianData of data.guardians) {
        let guardian;
        if (guardianData.ci) {
          const tutorCiHash = this.encryptionService.generateCiIndex(
            guardianData.ci,
          ) as string;
          guardian = await tx.guardian.findUnique({
            where: { ciHash: tutorCiHash },
          });
        }

        const guardianFields = {
          complement: guardianData.complement,
          expedition: guardianData.expedition,
          names: guardianData.names,
          lastNamePaterno: guardianData.lastNamePaterno,
          lastNameMaterno: guardianData.lastNameMaterno,

          // 🔥 Teléfono encriptado
          phone: guardianData.phone
            ? this.encryptionService.encrypt(guardianData.phone)
            : undefined,

          language: guardianData.language,
          occupation: guardianData.occupation,
          educationLevel: guardianData.educationLevel,
          birthDate: guardianData.birthDate
            ? new Date(guardianData.birthDate)
            : undefined,
          jobTitle: guardianData.jobTitle,
          institution: guardianData.institution,
        };

        if (!guardian) {
          guardian = await tx.guardian.create({
            data: {
              // 🔥 Guardamos encriptado y con Hash
              ciHash: guardianData.ci
                ? this.encryptionService.generateCiIndex(guardianData.ci)
                : undefined,
              ci: guardianData.ci
                ? this.encryptionService.encrypt(guardianData.ci)
                : undefined,
              ...guardianFields,
            },
          });
        } else {
          // Tutor ya registrado (otro hijo o gestión anterior): se actualiza con lo declarado.
          guardian = await tx.guardian.update({
            where: { id: guardian.id },
            data: withoutBlanks(guardianFields),
          });
        }

        // 5.4 parentesco y 5.5 fecha de registro dependen del vínculo, no de la persona.
        const linkExtras = {
          kinship: guardianData.kinship || null,
          registeredAt: guardianData.registeredAt
            ? new Date(guardianData.registeredAt)
            : null,
        };
        await tx.studentGuardian.upsert({
          where: {
            studentId_guardianId: {
              studentId: student.id,
              guardianId: guardian.id,
            },
          },
          update: { relationship: guardianData.relationship, ...linkExtras },
          create: {
            studentId: student.id,
            guardianId: guardian.id,
            relationship: guardianData.relationship,
            ...linkExtras,
          },
        });
      }

      // 5. CREAR LA INSCRIPCIÓN OFICIAL
      const enrollment = await tx.enrollment.create({
        data: {
          studentId: student.id,
          classroomId: data.classroomId,
          academicYearId: data.academicYearId,
          enrollmentType: data.enrollmentType,
          status: EnrollmentStatus.REVISION_SIE,
        },
      });

      // 6. GUARDAR EL FORMULARIO RUDE
      if (data.rudeData) {
        await tx.rudeRecord.create({
          data: {
            enrollmentId: enrollment.id,
            ...data.rudeData,
          },
        });
      }

      return {
        message: 'Inscripción y Formulario RUDE procesados con éxito',
        studentId: student.id,
        enrollmentId: enrollment.id,
      };
    });
  }

  /** Comprobaciones del lote comunes a la revisión previa y a la importación. */
  private async assertImportable(
    file: Express.Multer.File,
    academicYearId: string,
    globalStatus: string,
    classroomId: string,
  ): Promise<string> {
    if (!file)
      throw new BadRequestException('No se proporcionó ningún archivo');
    if (!classroomId)
      throw new BadRequestException('Debe seleccionar un curso destino');

    const requestedStatus = String(globalStatus ?? '')
      .trim()
      .toUpperCase();
    if (
      requestedStatus &&
      !(IMPORT_STATUSES as string[]).includes(requestedStatus)
    ) {
      throw new BadRequestException(
        'El estado del lote debe ser REVISION_SIE o INSCRITO.',
      );
    }

    const year = await this.prisma.academicYear.findUnique({
      where: { id: academicYearId },
      select: { status: true, year: true },
    });
    if (!year) throw new NotFoundException('La gestión indicada no existe.');
    if (year.status === 'CLOSED') {
      throw new BadRequestException(
        `La gestión ${year.year} está cerrada: no se pueden importar inscripciones.`,
      );
    }
    return requestedStatus;
  }

  /**
   * Revisión previa: los mismos controles que la importación, sin guardar nada. Un problema
   * de una fila no impide importar las demás.
   */
  async previewImport(
    file: Express.Multer.File,
    academicYearId: string,
    globalStatus: string,
    classroomId: string,
    rawMapping?: string,
  ) {
    const requestedStatus = await this.assertImportable(
      file,
      academicYearId,
      globalStatus,
      classroomId,
    );
    const { sheet, rows } = readRows(file.buffer);
    const headers = readHeaders(sheet, rows);
    const mapping = parseMapping(rawMapping) ?? suggestMapping(headers);

    const classroom = await this.prisma.classroom.findUnique({
      where: { id: classroomId },
      select: { capacity: true, academicYearId: true },
    });
    if (!classroom || classroom.academicYearId !== academicYearId) {
      throw new BadRequestException(
        'El curso destino no pertenece a la gestión elegida.',
      );
    }
    const occupied = await this.prisma.enrollment.count({
      where: { classroomId, status: { in: SEAT_STATUSES } },
    });
    const freeSeats = Math.max(0, classroom.capacity - occupied);

    const parsed = rows.map(({ row, cells }) => {
      const data = mapRow(cells, mapping);
      const ci = String(data.CI_Estudiante ?? '').trim();
      const errors = rowProblems(data);
      let rudeCode: string | null = null;
      try {
        rudeCode = normalizeRudeCode(data.RUDE);
      } catch {
        // Ya figura entre los problemas de la fila.
      }
      return {
        row,
        data,
        ciHash: ci ? this.encryptionService.generateCiIndex(ci) : null,
        rudeCode,
        errors,
        warnings: [] as string[],
      };
    });

    const hashes = parsed.flatMap((r) => (r.ciHash ? [r.ciHash] : []));
    const rudeCodes = parsed.flatMap((r) => (r.rudeCode ? [r.rudeCode] : []));
    const known = await this.prisma.student.findMany({
      where: {
        OR: [{ ciHash: { in: hashes } }, { rudeCode: { in: rudeCodes } }],
      },
      select: {
        ciHash: true,
        rudeCode: true,
        names: true,
        lastNamePaterno: true,
        enrollments: { where: { academicYearId }, select: { id: true } },
      },
    });
    const byCi = new Map(known.map((s) => [s.ciHash, s]));
    const byRude = new Map(known.map((s) => [s.rudeCode, s]));
    const fullName = (s: { names: string; lastNamePaterno: string | null }) =>
      [s.names, s.lastNamePaterno].filter(Boolean).join(' ');

    const firstRowByCi = new Map<string, number>();
    const firstRowByRude = new Map<string, number>();
    let seats = freeSeats;
    for (const r of parsed) {
      const student = r.ciHash ? byCi.get(r.ciHash) : undefined;
      if (r.ciHash) {
        const first = firstRowByCi.get(r.ciHash);
        if (first) r.errors.push(`El CI se repite: ya está en la fila ${first}`);
        else firstRowByCi.set(r.ciHash, r.row);
      }
      if (r.rudeCode) {
        const first = firstRowByRude.get(r.rudeCode);
        if (first)
          r.errors.push(`El código RUDE se repite: ya está en la fila ${first}`);
        else firstRowByRude.set(r.rudeCode, r.row);
        const owner = byRude.get(r.rudeCode);
        if (owner && owner !== student)
          r.errors.push(`El código RUDE ya es de ${fullName(owner)}`);
      }
      if (student) {
        const same = sameStudentName(student, {
          names: String(r.data.Nombres ?? ''),
          lastNamePaterno: r.data.Apellido_Paterno,
        });
        if (!same) r.errors.push(`El CI ya pertenece a ${fullName(student)}`);
        else if (student.enrollments.length)
          r.errors.push('Ya está inscrito en esta gestión');
        else r.warnings.push('Ya tiene ficha: se usará la registrada');
      }
      if (requestedStatus === 'INSCRITO' && !r.rudeCode)
        r.warnings.push('Sin código RUDE: entrará en Revisión SIE');
      if (!r.errors.length && seats-- <= 0)
        r.errors.push('No queda cupo en el curso');
    }

    const result = parsed.map((r) => ({
      row: r.row,
      name: [r.data.Apellido_Paterno, r.data.Apellido_Materno, r.data.Nombres]
        .map((v) => String(v ?? '').trim().toUpperCase())
        .filter(Boolean)
        .join(' '),
      errors: r.errors,
      warnings: r.warnings,
    }));
    return {
      headers,
      samples: columnSamples(headers, rows),
      mapping,
      freeSeats,
      total: result.length,
      errorCount: result.filter((r) => r.errors.length).length,
      warningCount: result.filter((r) => !r.errors.length && r.warnings.length)
        .length,
      rows: result.slice(0, PREVIEW_ROWS),
    };
  }

  async importStudentsFromExcel(
    file: Express.Multer.File,
    academicYearId: string,
    globalStatus: string,
    classroomId: string,
    rawMapping?: string,
  ) {
    const requestedStatus = await this.assertImportable(
      file,
      academicYearId,
      globalStatus,
      classroomId,
    );
    const mapping = parseMapping(rawMapping);
    const { rows: data } = readRows(file.buffer);

    let successCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    for (const { row, cells } of data) {
      try {
        const rowData = mapRow(cells, mapping) as any;

        const ciEstudiante = rowData.CI_Estudiante
          ? String(rowData.CI_Estudiante).trim()
          : null;
        const nombres = rowData.Nombres ? String(rowData.Nombres).trim() : null;
        const ciTutor = rowData.CI_Tutor
          ? String(rowData.CI_Tutor).trim()
          : null;
        const nombresTutor = rowData.Nombres_Tutor
          ? String(rowData.Nombres_Tutor).trim()
          : null;

        if (!nombres || !ciEstudiante || !ciTutor || !nombresTutor) {
          throw new Error(
            'Faltan datos obligatorios para el Kardex (Nombres, CI_Estudiante, CI_Tutor o Nombres_Tutor)',
          );
        }

        // Datos que el RUDE necesita bien escritos: si no se entienden, la fila se rechaza.
        const rudeCode = normalizeRudeCode(rowData.RUDE);
        const birthDate = parseBirthDate(rowData.Fecha_Nacimiento);
        const gender = parseGender(rowData.Genero);
        const enrollmentType = parseEnrollmentType(rowData.Tipo_Inscripcion);
        const { relationship, kinship } = parseRelationship(rowData.Parentesco);
        const rawPhone = rowData.Celular_Tutor
          ? String(rowData.Celular_Tutor).trim()
          : null;

        await this.prisma.$transaction(async (tx) => {
          // --- A. MANEJO DEL ESTUDIANTE (BÚSQUEDA SEGURA) ---
          const studentCiHash = this.encryptionService.generateCiIndex(
            ciEstudiante,
          ) as string;
          let student = await tx.student.findUnique({
            where: { ciHash: studentCiHash },
          });

          if (
            student &&
            !sameStudentName(student, {
              names: nombres,
              lastNamePaterno: rowData.Apellido_Paterno,
            })
          ) {
            throw new Error(
              `El CI ya pertenece a ${[student.names, student.lastNamePaterno].filter(Boolean).join(' ')}, no a ${[nombres, rowData.Apellido_Paterno].filter(Boolean).join(' ').toUpperCase()}. Revisa el CI de la fila.`,
            );
          }

          if (!student) {
            student = await tx.student.create({
              data: {
                // 🔥 Guardamos encriptado y con Hash
                ciHash: studentCiHash,
                ci: this.encryptionService.encrypt(ciEstudiante),

                documentType: 'CI',
                names: nombres.toUpperCase(),
                lastNamePaterno: rowData.Apellido_Paterno
                  ? String(rowData.Apellido_Paterno).toUpperCase()
                  : null,
                lastNameMaterno: rowData.Apellido_Materno
                  ? String(rowData.Apellido_Materno).toUpperCase()
                  : null,
                birthDate,
                gender,
                rudeCode: rudeCode,
              },
            });
          } else if (rudeCode) {
            await tx.student.update({
              where: { id: student.id },
              data: { rudeCode: rudeCode },
            });
          }

          // --- B. MANEJO DEL TUTOR Y HERMANOS (BÚSQUEDA SEGURA) ---
          const tutorCiHash = this.encryptionService.generateCiIndex(
            ciTutor,
          ) as string;
          let guardian = await tx.guardian.findUnique({
            where: { ciHash: tutorCiHash },
          });

          if (!guardian) {
            guardian = await tx.guardian.create({
              data: {
                // 🔥 Guardamos encriptado y con Hash
                ciHash: tutorCiHash,
                ci: this.encryptionService.encrypt(ciTutor),

                names: nombresTutor.toUpperCase(),
                lastNamePaterno: rowData.Paterno_Tutor
                  ? String(rowData.Paterno_Tutor).toUpperCase()
                  : null,

                // 🔥 Teléfono encriptado
                phone: rawPhone
                  ? this.encryptionService.encrypt(rawPhone)
                  : null,
              },
            });
          } else if (rawPhone) {
            // Tutor ya registrado: el celular del Excel es el contacto vigente.
            guardian = await tx.guardian.update({
              where: { id: guardian.id },
              data: { phone: this.encryptionService.encrypt(rawPhone) },
            });
          }

          await tx.studentGuardian.upsert({
            where: {
              studentId_guardianId: {
                studentId: student.id,
                guardianId: guardian.id,
              },
            },
            update: {},
            create: {
              studentId: student.id,
              guardianId: guardian.id,
              relationship,
              kinship,
            },
          });

          // --- C. CUPOS EN TIEMPO REAL CON BLOQUEO ---
          const classroomLock = await tx.$queryRaw<any[]>`
            SELECT id, capacity, grade, section, academic_year_id FROM classrooms WHERE id = ${classroomId} FOR UPDATE
          `;
          if (!classroomLock || classroomLock.length === 0) {
            throw new Error(`El curso destino no existe.`);
          }
          const classroom = classroomLock[0];
          if (classroom.academic_year_id !== academicYearId) {
            throw new Error(
              'El curso destino no pertenece a la gestión elegida.',
            );
          }

          const occupiedSeats = await tx.enrollment.count({
            where: {
              classroomId: classroomId,
              status: { in: SEAT_STATUSES },
            },
          });

          if (occupiedSeats >= classroom.capacity) {
            throw new Error(
              `El curso ${classroom.grade} "${classroom.section}" está lleno.`,
            );
          }

          // --- D. DUPLICIDAD ---
          const exists = await tx.enrollment.findUnique({
            where: {
              studentId_academicYearId: {
                studentId: student.id,
                academicYearId,
              },
            },
          });

          if (exists)
            throw new Error(`El estudiante ya está inscrito en esta gestión.`);

          // --- E. INSCRIPCIÓN ---
          // INSCRITO solo con código RUDE (ya figura en el SIE); lo demás, a revisión.
          const finalStatus = resolveImportStatus(requestedStatus, rudeCode);

          const enrollment = await tx.enrollment.create({
            data: {
              studentId: student.id,
              classroomId: classroomId,
              academicYearId: academicYearId,
              enrollmentType,
              status: finalStatus,
            },
          });

          await tx.rudeRecord.create({
            data: { enrollmentId: enrollment.id },
          });
        });

        successCount++;
      } catch (error: any) {
        errorCount++;
        errors.push(`Fila ${row}: ${error.message}`);
      }
    }

    return {
      message: 'Procesamiento de Excel finalizado',
      totalRowsProcessed: data.length,
      successCount,
      /** El Excel solo trae datos básicos: la ficha RUDE se completa con el enlace de actualización. */
      pendingRudeCount: successCount,
      errorCount,
      errors,
    };
  }
}

/**
 * Quita textos vacíos, null y undefined: al actualizar un expediente existente
 * solo se escribe lo que se declaró. Casillas (booleanos) y listas sí se aplican.
 */
function withoutBlanks<T extends Record<string, unknown>>(data: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(data).filter(
      ([, v]) =>
        v !== undefined &&
        v !== null &&
        !(typeof v === 'string' && v.trim() === ''),
    ),
  ) as Partial<T>;
}
