import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { IdentityService } from './identity.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as fs from 'fs';
import * as path from 'path';
import { renderToBuffer } from '@react-pdf/renderer';
import { CarnetTemplate } from './templates/carnet.template';
import React from 'react';
import { Logger } from '@nestjs/common';
import { EncryptionService } from '../common/services/encryption.service';
import {
  toSafeFileSegment,
  newExportZipName,
  CARNETS_ZIP_PREFIX,
} from '../common/helpers/export-file';
import { CARNET_VALID_ENROLLMENT_STATUSES } from './identity.service';
const archiver = require('archiver');

@Processor('identity-queue')
export class IdentityProcessor extends WorkerHost {
  private readonly logger = new Logger(IdentityProcessor.name);

  constructor(
    private prisma: PrismaService,
    private identityService: IdentityService,
    private eventEmitter: EventEmitter2,
    private encryption: EncryptionService,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    if (job.name === 'generate-massive-carnets') {
      return this.handleMassiveCarnets(job.data);
    }
  }

  private async handleMassiveCarnets(data: {
    academicYearId: string;
    level?: any;
    classroomId?: string;
    userId: string;
  }) {
    this.logger.log('🪪 [WORKER] Iniciando generación de Carnets PVC...');
    const { academicYearId, level, classroomId, userId } = data;

    try {
      // Inscripciones vigentes (las mismas que la app y portería aceptan)
      const enrollments = await this.prisma.enrollment.findMany({
        where: {
          academicYearId,
          status: { in: [...CARNET_VALID_ENROLLMENT_STATUSES] },
          classroom: {
            id: classroomId || undefined,
            level: level || undefined,
          },
        },
        include: { student: true, classroom: true, academicYear: true },
      });

      if (enrollments.length === 0) {
        this.logger.warn('⚠️ [WORKER] No hay inscritos activos para generar carnets.');
        this.eventEmitter.emit('identity.massive.failed', {
          userId,
          academicYearId,
          message: 'No se encontraron estudiantes inscritos con los filtros seleccionados.',
        });
        return;
      }

      const exportsDir = path.join(process.cwd(), 'temp-exports');
      if (!fs.existsSync(exportsDir)) {
        fs.mkdirSync(exportsDir, { recursive: true });
      }

      const zipFileName = newExportZipName(CARNETS_ZIP_PREFIX);
      const zipFilePath = path.join(exportsDir, zipFileName);

      const output = fs.createWriteStream(zipFilePath);
      const createArchive = archiver.default || archiver;
      const archive = createArchive('zip', { zlib: { level: 9 } });

      const archivePromise = new Promise((resolve, reject) => {
        output.on('close', resolve);
        archive.on('error', reject);
      });

      archive.pipe(output);

      // Notificar progreso inicial
      this.eventEmitter.emit('identity.massive.progress', {
        userId,
        academicYearId,
        current: 0,
        total: enrollments.length,
        percentage: 0,
      });

      // 🔥 OPTIMIZACIÓN: Procesamiento por lotes concurrentes para liberar el Event Loop de Node
      const chunkArray = <T>(array: T[], size: number): T[][] => {
        const chunked: T[][] = [];
        for (let i = 0; i < array.length; i += size) {
          chunked.push(array.slice(i, i + size));
        }
        return chunked;
      };

      const batches = chunkArray(enrollments, 10);
      let processedCount = 0;
      const skipped: { name: string; classroom: string }[] = [];
      const usedNames = new Set<string>();

      for (const batch of batches) {
        await Promise.all(
          batch.map(async (enrollment) => {
            const student = enrollment.student;
            const fullName = [student.lastNamePaterno, student.lastNameMaterno, student.names]
              .filter(Boolean)
              .join(' ');
            const classroomLabel = `${enrollment.classroom.grade} ${enrollment.classroom.section} (${enrollment.classroom.level})`;
            try {
              // Reimprime la versión vigente o activa el carnet si aún no tenía; queda en el historial.
              const qrBase64 = await this.identityService.carnetForBatch(student.id, userId);

              const pdfBuffer = await renderToBuffer(
                React.createElement(CarnetTemplate, {
                  // El CI se guarda cifrado: se imprime legible.
                  student: { ...student, ci: this.encryption.decrypt(student.ci) },
                  enrollment,
                  qrBase64,
                }),
              );

              // Carpeta interna en el ZIP: Nivel / Curso_Paralelo / Apellido_Nombre_RUDE.pdf
              const folderName = `${enrollment.classroom.level}/${enrollment.classroom.grade}_${enrollment.classroom.section}`;
              const baseName = [
                toSafeFileSegment(student.lastNamePaterno, ''),
                toSafeFileSegment(student.names, ''),
                toSafeFileSegment(student.rudeCode, student.id.slice(0, 8)),
              ]
                .filter(Boolean)
                .join('_');
              let entryName = `${folderName}/${baseName}.pdf`;
              if (usedNames.has(entryName)) entryName = `${folderName}/${baseName}_${student.id.slice(0, 8)}.pdf`;
              usedNames.add(entryName);

              archive.append(pdfBuffer, { name: entryName });
            } catch (error) {
              skipped.push({ name: fullName || 'Estudiante sin nombre', classroom: classroomLabel });
              this.logger.error(
                `Error generando carnet para ${student.id}`,
                error instanceof Error ? error.stack : error,
              );
            }
          }),
        );

        processedCount += batch.length;
        const percentage = Math.min(
          100,
          Math.round((processedCount / enrollments.length) * 100),
        );

        this.eventEmitter.emit('identity.massive.progress', {
          userId,
          academicYearId,
          current: processedCount,
          total: enrollments.length,
          percentage,
        });
      }

      const generated = enrollments.length - skipped.length;
      if (generated === 0) {
        await archive.finalize();
        await archivePromise;
        fs.rmSync(zipFilePath, { force: true });
        this.eventEmitter.emit('identity.massive.failed', {
          userId,
          academicYearId,
          message: 'No se pudo generar ningún carnet del lote. Intenta de nuevo; si se repite, avisa a soporte.',
        });
        return;
      }

      // Los que fallaron no se pierden en silencio: van listados dentro del ZIP y en el aviso.
      if (skipped.length > 0) {
        const lines = [
          'CARNETS NO GENERADOS EN ESTE LOTE',
          'Vuelve a generarlos uno por uno desde Estudiantes > Carnet.',
          '',
          ...skipped.map((s, i) => `${i + 1}. ${s.name} - ${s.classroom}`),
          '',
        ];
        archive.append(lines.join('\r\n'), { name: 'NO_GENERADOS.txt' });
      }

      await archive.finalize();
      await archivePromise;

      this.logger.log(`✅ [WORKER] Lote de Carnets ZIP generado: ${zipFileName}`);
      this.eventEmitter.emit('identity.massive.completed', {
        userId,
        academicYearId,
        fileName: zipFileName,
        generated,
        skipped: skipped.length,
        skippedNames: skipped.slice(0, 20).map((s) => `${s.name} (${s.classroom})`),
      });
    } catch (err: any) {
      this.logger.error('Error fatal procesando carnets masivos', err?.stack || err);
      this.eventEmitter.emit('identity.massive.failed', {
        userId,
        academicYearId,
        // El detalle técnico queda en el log; al usuario solo un texto claro.
        message: 'No se pudo generar el lote de carnets. Intenta de nuevo; si se repite, avisa a soporte.',
      });
    }
  }
}
