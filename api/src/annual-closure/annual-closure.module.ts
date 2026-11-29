import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AnnualClosureController } from './annual-closure.controller';
import { AnnualClosureService } from './annual-closure.service';
import { AnnualClosureListener } from './annual-closure.listener';
import { SystemNotificationsModule } from '../system-notifications/system-notifications.module';

@Module({
  imports: [PrismaModule, SystemNotificationsModule],
  controllers: [AnnualClosureController],
  providers: [AnnualClosureService, AnnualClosureListener],
  exports: [AnnualClosureService],
})
export class AnnualClosureModule {}
