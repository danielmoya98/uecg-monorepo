import { Injectable, Logger, Optional } from '@nestjs/common';
import * as admin from 'firebase-admin';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';

/** Códigos de FCM que indican que el token ya no sirve (app desinstalada, token rotado). */
const DEAD_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

/**
 * Clave privada de la cuenta de servicio tal como llega por variable de entorno.
 * En el .env los saltos de línea vienen escapados (\\n); en paneles como el de Render
 * es fácil pegarla con las comillas del .env, y entonces Firebase no la reconoce.
 */
export function normalizePrivateKey(raw: string): string {
  let key = raw.trim();
  if (key.length > 1 && (key[0] === '"' || key[0] === "'") && key.endsWith(key[0])) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, '\n').replace(/\r/g, '');
}

@Injectable()
export class FirebaseService {
  private readonly logger = new Logger(FirebaseService.name);
  private warnedNotReady = false;

  constructor(@Optional() private readonly prisma?: PrismaService) {
    // Inicializamos Firebase SOLO si no ha sido inicializado antes
    if (admin.apps.length) return;
    try {
      const credential = this.resolveCredential();
      if (!credential) {
        this.logger.error(
          'Firebase sin configurar: no hay archivo de credenciales ni variables FIREBASE_*. Las notificaciones push están desactivadas.',
        );
        return;
      }
      admin.initializeApp({ credential: admin.credential.cert(credential.account) });
      this.logger.log(`🔥 Firebase Admin inicializado (${credential.source})`);
    } catch (error) {
      this.logger.error('Error al inicializar Firebase Admin', error);
    }
  }

  /** ¿Firebase arrancó de verdad? (no basta con que existan las variables). */
  get isReady(): boolean {
    return admin.apps.length > 0;
  }

  /**
   * Orden de búsqueda de credenciales:
   * 1. `FIREBASE_CREDENTIALS_PATH` (ruta al JSON de la cuenta de servicio, relativa a la carpeta de la API).
   * 2. `firebase-credentials.json` en la carpeta de la API.
   * 3. Variables `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` y `FIREBASE_PRIVATE_KEY`.
   */
  private resolveCredential(): { account: admin.ServiceAccount; source: string } | null {
    const candidates = [process.env.FIREBASE_CREDENTIALS_PATH, 'firebase-credentials.json']
      .filter((p): p is string => !!p?.trim())
      .map((p) => path.resolve(process.cwd(), p.trim()));

    for (const file of new Set(candidates)) {
      if (!fs.existsSync(file)) continue;
      const account = JSON.parse(fs.readFileSync(file, 'utf8')) as admin.ServiceAccount;
      return { account, source: `archivo ${path.basename(file)}` };
    }
    if (process.env.FIREBASE_CREDENTIALS_PATH) {
      this.logger.warn(
        `FIREBASE_CREDENTIALS_PATH apunta a un archivo que no existe (${process.env.FIREBASE_CREDENTIALS_PATH}).`,
      );
    }

    const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
    if (FIREBASE_PROJECT_ID && FIREBASE_CLIENT_EMAIL && FIREBASE_PRIVATE_KEY) {
      return {
        account: {
          projectId: FIREBASE_PROJECT_ID,
          clientEmail: FIREBASE_CLIENT_EMAIL,
          privateKey: normalizePrivateKey(FIREBASE_PRIVATE_KEY),
        },
        source: 'variables de entorno',
      };
    }
    return null;
  }

  async sendMulticastNotification(
    tokens: string[],
    title: string,
    body: string,
    dataPayload?: Record<string, string>,
  ) {
    if (!tokens || tokens.length === 0) return null;
    if (!this.isReady) {
      if (!this.warnedNotReady) {
        this.warnedNotReady = true;
        this.logger.warn('Push omitido: Firebase no está inicializado.');
      }
      return null;
    }

    try {
      const message: admin.messaging.MulticastMessage = {
        tokens: tokens,
        notification: { title, body },
        data: dataPayload,
        android: {
          priority: 'high',
          notification: {
            sound: 'default',
            channelId: 'high_importance_channel',
          },
        },
        apns: {
          payload: { aps: { sound: 'default' } },
        },
      };

      const response = await admin.messaging().sendEachForMulticast(message);

      this.logger.log(
        `Push FCM -> Éxitos: ${response.successCount}, Fallos: ${response.failureCount}`,
      );

      if (response.failureCount > 0) {
        const dead: string[] = [];
        response.responses.forEach((resp, idx) => {
          if (resp.success) return;
          const code = resp.error?.code ?? '';
          if (DEAD_TOKEN_CODES.has(code)) dead.push(tokens[idx]);
          else
            this.logger.error(
              `❌ Token [${tokens[idx].substring(0, 15)}...]: ${code || resp.error?.message}`,
            );
        });
        await this.forgetTokens(dead);
      }

      return response;
    } catch (error) {
      this.logger.error('Error enviando notificación Push', error);
      throw error;
    }
  }

  /** Desvincula los tokens muertos para no volver a intentarlos en cada envío. */
  private async forgetTokens(tokens: string[]) {
    if (tokens.length === 0 || !this.prisma) return;
    try {
      const { count } = await this.prisma.userSession.updateMany({
        where: { fcmToken: { in: tokens } },
        data: { fcmToken: null },
      });
      this.logger.log(`🧹 ${count} sesión(es) con token FCM inválido desvinculadas.`);
    } catch (error) {
      this.logger.warn(`No se pudieron limpiar tokens FCM inválidos: ${String(error)}`);
    }
  }
}
