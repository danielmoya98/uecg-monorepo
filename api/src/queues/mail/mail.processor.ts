import { Processor, WorkerHost } from '@nestjs/bullmq';

import { Job } from 'bullmq';

import { Injectable, Logger } from '@nestjs/common';

import { NotificationService } from '../../notifications/notification.service';

@Injectable()
@Processor('mail')
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(private readonly notificationService: NotificationService) {
    super();
  }

  // ======================================================
  // PROCESS JOBS
  // ======================================================

  async process(job: Job<any>) {
    this.logger.log(`📨 Procesando job: ${job.name}`);

    switch (job.name) {
      // ======================================================
      // PUSH
      // ======================================================

      case 'push-notification':
        return this.handlePushNotification(job.data);

      // ======================================================
      // UNKNOWN
      // ======================================================

      default:
        this.logger.warn(`⚠️ Job desconocido: ${job.name}`);
    }
  }

  // ======================================================
  // PUSH
  // ======================================================

  private async handlePushNotification(payload: {
    tokens: string[];

    title: string;

    body: string;

    dataPayload?: Record<string, string>;
  }) {
    return this.notificationService.sendPushNotification(payload);
  }
}
