import { Module } from '@nestjs/common';
import { GuardiansService } from './guardians.service';
import { GuardiansController } from './guardians.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AttendanceModule } from '../attendance/attendance.module';
import { DisciplineModule } from '../discipline/discipline.module';
import { GuardianLinksController } from './guardian-links.controller';
import { GuardianLinksService } from './guardian-links.service';
import { EncryptionService } from '../common/services/encryption.service'; // 🔥 IMPORTADO

@Module({
  imports: [PrismaModule, AttendanceModule, DisciplineModule],
  controllers: [GuardiansController, GuardianLinksController],
  providers: [
    GuardiansService,
    GuardianLinksService,
    EncryptionService, // 🔥 REGISTRADO COMO PROVEEDOR PARA LA INYECCIÓN DE DEPENDENCIAS
  ],
  exports: [GuardiansService],
})
export class GuardiansModule {}
