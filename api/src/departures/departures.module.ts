import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { IdentityModule } from '../identity/identity.module';
import { FirebaseModule } from '../firebase/firebase.module';
import { DeparturesService } from './departures.service';
import { DeparturesController } from './departures.controller';

@Module({
  imports: [PrismaModule, IdentityModule, FirebaseModule],
  controllers: [DeparturesController],
  providers: [DeparturesService],
  exports: [DeparturesService],
})
export class DeparturesModule {}
