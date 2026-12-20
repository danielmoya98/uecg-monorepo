import { Module } from '@nestjs/common';
import { PublicWebsiteController, WebsiteController } from './website.controller';
import { WebsitePhotosService } from './website-photos.service';
import { WebsiteService } from './website.service';
import { LandingRebuildService } from './landing-rebuild.service';

@Module({
  controllers: [WebsiteController, PublicWebsiteController],
  providers: [WebsiteService, WebsitePhotosService, LandingRebuildService],
})
export class WebsiteModule {}
