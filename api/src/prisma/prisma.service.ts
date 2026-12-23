import { Injectable } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from 'prisma/generated/client';
import { envs } from 'src/config/envs';
import { withAuditCapture } from './audit-capture';

@Injectable()
export class PrismaService extends PrismaClient {
  constructor() {
    const adapter = new PrismaPg({ connectionString: envs.DATABASE_URL });
    super({
      adapter,
      // Publicada no se escribe cada consulta: taparía los errores en el log.
      log: process.env.NODE_ENV === 'production' ? ['warn', 'error'] : ['query', 'info', 'warn', 'error'],
    });
    // Modo auditor: el servicio que reciben los módulos anota el antes y el después.
    return withAuditCapture(this);
  }
}
