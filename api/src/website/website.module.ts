import { Module } from '@nestjs/common';
import { PublicWebsiteController, WebsiteController } from './website.controller';
import { WebsiteService } from './website.service';
import { LandingRebuildService } from './landing-rebuild.service';

@Module({
  controllers: [WebsiteController, PublicWebsiteController],
  providers: [WebsiteService, LandingRebuildService],
})
export class WebsiteModule {}
