import { Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AuditInterceptor } from './interceptors/audit.interceptor';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service'; // 🔥 IMPORTAMOS EL SERVICIO
import { AuditHistoryService } from './audit-history.service';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [PrismaModule, JwtModule.register({ secret: process.env.JWT_SECRET })],
  controllers: [AuditController],
  providers: [
    AuditHistoryService,
    AuditService, // 🔥 REGISTRAMOS EL CRON JOB
    {
      provide: APP_INTERCEPTOR,
      useClass: AuditInterceptor,
    },
  ],
})
export class AuditModule {}
