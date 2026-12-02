import { Module } from '@nestjs/common';
import { PublicWebsiteController, WebsiteController } from './website.controller';
import { WebsiteService } from './website.service';

@Module({
  controllers: [WebsiteController, PublicWebsiteController],
  providers: [WebsiteService],
})
export class WebsiteModule {}
