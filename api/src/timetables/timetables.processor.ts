import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import * as fs from 'fs';
import * as path from 'path';
import { Logger } from '@nestjs/common';
import { Classroom, ClassPeriod } from '../../prisma/generated/client';
const archiver = require('archiver');

// 🔥 1. Importaciones de React-PDF
import { renderToBuffer } from '@react-pdf/renderer';
import { TimetableTemplate } from './templates/timetable.template';
import { InstitutionConfigService } from '../institutions/institution-config.service';
import {
  CalendarSeasonsService,
  SeasonWithPeriods,
  TimetableVariant,
} from '../calendar-seasons/calendar-seasons.service';
import React from 'react';
import { newExportZipName, TIMETABLES_ZIP_PREFIX } from '../common/helpers/export-file';

@Processor('timetables-queue')
export class TimetablesProcessor extends WorkerHost {
  private readonly logger = new Logger(TimetablesProcessor.name);

  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2,
    private seasons: CalendarSeasonsService,
    private institutionConfig: InstitutionConfigService,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    if (job.name === 'generate-massive-zip') {
      return this.handleMassiveZip(job.data);
    }
  }

  private async handleMassiveZip(data: {
    academicYearId: string;
    userId: string;
    variant?: TimetableVariant;
  }) {
    this.logger.log(
      '👷‍♂️ [WORKER] Iniciando generación masiva de PDFs de forma nativa...',
    );
    const { academicYearId, userId } = data;

    try {
      // 🚀 PRECARGA DE DATOS: Obtenemos todas las aulas con su año escolar en una sola consulta
      const classrooms = await this.prisma.classroom.findMany({
        where: { academicYearId },
        include: { academicYear: true },
      });

      if (classrooms.length === 0) {
        this.logger.warn('⚠️ [WORKER] No hay aulas registradas en esta gestión.');
        this.eventEmitter.emit('timetables.massive.failed', {
          userId,
          academicYearId,
          message: 'No se encontraron cursos o aulas registrados en esta gestión académica.',
        });
        return;
      }

      // 🚀 OPTIMIZACIÓN N+1: Cargamos todos los bloques horarios una vez y los agrupamos en memoria
      const allPeriods = await this.prisma.classPeriod.findMany({
        orderBy: { order: 'asc' },
      });

      const periodsByShift = {
        MANANA: allPeriods.filter((p) => p.shift === 'MANANA'),
        TARDE: allPeriods.filter((p) => p.shift === 'TARDE'),
        NOCHE: allPeriods.filter((p) => p.shift === 'NOCHE'),
      };

      const exportsDir = path.join(process.cwd(), 'temp-exports');
      if (!fs.existsSync(exportsDir))
        fs.mkdirSync(exportsDir, { recursive: true });

      const zipFileName = newExportZipName(`${TIMETABLES_ZIP_PREFIX}${academicYearId}_`);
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
      this.eventEmitter.emit('timetables.massive.progress', {
        userId,
        academicYearId,
        current: 0,
        total: classrooms.length,
        percentage: 0,
      });

      let processedClassrooms = 0;

      // 🚀 Bucle limpio y optimizado a O(1) consultas repetitivas de aulas y periodos
      // Horario de invierno por turno (según la variante pedida; por defecto, la vigente)
      const seasonByShift = new Map<string, SeasonWithPeriods | null>();
      for (const shift of new Set(classrooms.map((c) => c.shift))) {
        seasonByShift.set(
          shift,
          await this.seasons.timetableSeason(academicYearId, shift, data.variant ?? 'auto'),
        );
      }

      for (const classroom of classrooms) {
        const season = seasonByShift.get(classroom.shift) ?? null;
        const periods = CalendarSeasonsService.withSeasonTimes(
          periodsByShift[classroom.shift] || [],
          season,
        );
        const pdfBuffer = await this.generatePdfBuffer(classroom, periods, season);
        const fileName = `${classroom.level}/${classroom.grade}_${classroom.section}.pdf`;
        archive.append(pdfBuffer, { name: fileName });

        processedClassrooms++;
        const percentage = Math.min(
          100,
          Math.round((processedClassrooms / classrooms.length) * 100),
        );

        this.eventEmitter.emit('timetables.massive.progress', {
          userId,
          academicYearId,
          current: processedClassrooms,
          total: classrooms.length,
          percentage,
        });
      }

      await archive.finalize();
      await archivePromise;

      this.logger.log(`✅ [WORKER] ZIP generado con éxito: ${zipFileName}`);
      this.eventEmitter.emit('timetables.massive.completed', {
        userId,
        academicYearId,
        fileName: zipFileName,
      });
    } catch (err: any) {
      this.logger.error('Error fatal procesando horarios masivos', err?.stack || err);
      this.eventEmitter.emit('timetables.massive.failed', {
        userId,
        academicYearId,
        // El detalle técnico queda en el log; al usuario solo un texto claro.
        message: 'No se pudo generar el lote de horarios. Intenta de nuevo; si se repite, avisa a soporte.',
      });
    }
  }

  // 🔥 3. Generador optimizado sin N+1 query a base de datos de aulas y bloques
  private async generatePdfBuffer(
    classroom: Classroom,
    periods: ClassPeriod[],
    season: SeasonWithPeriods | null = null,
  ): Promise<Buffer> {
    const slots = await this.prisma.scheduleSlot.findMany({
      where: { classroomId: classroom.id },
      include: {
        teacherAssignment: { include: { subject: true, teacher: true } },
        physicalSpace: true,
      },
    });

    const institution = await this.institutionConfig.getOrNull();
    // Renderizamos el componente de React directamente a Buffer de memoria
    return await renderToBuffer(
      React.createElement(TimetableTemplate, {
        classroom,
        periods,
        slots,
        season,
        institutionName: institution?.name,
      }),
    );
  }
}
