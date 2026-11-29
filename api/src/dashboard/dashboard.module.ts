import { Module } from '@nestjs/common';

import { DashboardController } from './dashboard.controller';

import { DashboardService } from './dashboard.service';

import { PrismaModule } from '../prisma/prisma.module';

import { InstitutionsModule } from '../institutions/institutions.module';

import { FirebaseModule } from '../firebase/firebase.module';

@Module({
  imports: [PrismaModule, InstitutionsModule, FirebaseModule],

  controllers: [DashboardController],

  providers: [DashboardService],
})
export class DashboardModule {}
