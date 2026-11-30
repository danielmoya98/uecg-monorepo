import { Injectable, Logger } from '@nestjs/common';

import { FirebaseService } from '../firebase/firebase.service';

@Injectable()
export class NotificationService {
  private readonly logger = new Logger(NotificationService.name);

  constructor(
    private readonly firebaseService: FirebaseService,
  ) {}

  // ======================================================
  // PUSH NOTIFICATION
  // ======================================================

  async sendPushNotification(payload: {
    tokens: string[];

    title: string;

    body: string;

    dataPayload?: Record<string, string>;
  }) {
    this.logger.log(`📲 NotificationService -> Push`);

    return this.firebaseService.sendMulticastNotification(
      payload.tokens,
      payload.title,
      payload.body,
      payload.dataPayload,
    );
  }
}
