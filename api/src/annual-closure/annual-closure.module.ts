import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AnnualClosureController } from './annual-closure.controller';
import { AnnualClosureService } from './annual-closure.service';

@Module({
  imports: [PrismaModule],
  controllers: [AnnualClosureController],
  providers: [AnnualClosureService],
  exports: [AnnualClosureService],
})
export class AnnualClosureModule {}
