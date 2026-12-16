import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';
import { SystemNotificationsService } from '../system-notifications/system-notifications.service';
import { PromotionStatus } from '../../prisma/generated/client';
import type { DictamenIssuedEvent } from './annual-closure.service';

const LABEL: Partial<Record<PromotionStatus, string>> = {
  PROMOVIDO: 'Promovido',
  RETENIDO: 'Retenido',
  EGRESADO: 'Egresado (bachiller)',
};

/** Avisa al estudiante y a sus tutores cuando se emite su dictamen anual. */
@Injectable()
export class AnnualClosureListener {
  private readonly logger = new Logger(AnnualClosureListener.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: SystemNotificationsService,
  ) {}

  @OnEvent('annual-closure.dictamen.issued', { async: true })
  async onDictamen(e: DictamenIssuedEvent) {
    try {
      const statusById = new Map(e.results.map((r) => [r.enrollmentId, r.status]));
      const reinforcementById = new Map(e.results.map((r) => [r.enrollmentId, r.reinforcement ?? []]));
      const enrollments = await this.prisma.enrollment.findMany({
        where: { id: { in: [...statusById.keys()] } },
        select: {
          id: true,
          academicYear: { select: { year: true } },
          student: {
            select: {
              id: true,
              names: true,
              user: { select: { id: true, status: true } },
              guardians: { select: { guardian: { select: { user: { select: { id: true, status: true } } } } } },
            },
          },
        },
      });

      const jobs: Promise<unknown>[] = [];
      for (const en of enrollments) {
        const status = statusById.get(en.id)!;
        const label = LABEL[status] ?? status;
        const year = en.academicYear?.year ?? '';
        const type = status === 'RETENIDO' ? 'WARNING' : 'SUCCESS';
        const metadata = { type: 'ANNUAL_DICTAMEN', studentId: en.student.id, status };
        const firstName = en.student.names.split(' ')[0];
        // Primaria: promovido con refuerzo en las materias con promedio menor a 51.
        const reinforcement = reinforcementById.get(en.id) ?? [];
        const refuerzo = reinforcement.length > 0
          ? ` Requiere refuerzo pedagógico en: ${reinforcement.join(', ')}.`
          : '';

        const own = en.student.user;
        if (own?.id && own.status === 'ACTIVE') {
          jobs.push(
            this.notifications.createNotification(own.id, {
              type,
              title: `Resultado de la gestión ${year}: ${label}`,
              message: `Ya puedes ver tu boletín anual con la nota final de cada materia.${refuerzo}`,
              metadata,
            } as any),
          );
        }
        for (const g of en.student.guardians) {
          const user = g.guardian.user;
          if (!user?.id || user.status !== 'ACTIVE') continue;
          jobs.push(
            this.notifications.createNotification(user.id, {
              type,
              title: `${firstName}: ${label} en la gestión ${year}`,
              message: `Ya puede ver el boletín anual de ${firstName} con la nota final de cada materia.${refuerzo}`,
              metadata,
            } as any),
          );
        }
      }
      await Promise.allSettled(jobs);
    } catch (error) {
      this.logger.error('Aviso de dictamen anual no enviado', error as Error);
    }
  }
}
