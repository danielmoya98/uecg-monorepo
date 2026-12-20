import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Response } from 'express';
import { cleanWebsitePhoto } from '../files/document';
import { FilesService } from '../files/files.service';
import { PrismaService } from '../prisma/prisma.service';
import { LandingRebuildService } from './landing-rebuild.service';
import { WEBSITE_LIMITS } from './website.constants';

/** Fotos que sube el colegio para la landing. Son públicas: nunca rostros de estudiantes ni familiares. */
@Injectable()
export class WebsitePhotosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: FilesService,
    private readonly landing: LandingRebuildService,
  ) {}

  async upload(label: string, input: Buffer | undefined, userId: string) {
    if (!input) throw new BadRequestException('Elige una foto.');
    if ((await this.prisma.websitePhoto.count()) >= WEBSITE_LIMITS.uploadedPhotos) {
      throw new BadRequestException(
        `Ya hay ${WEBSITE_LIMITS.uploadedPhotos} fotos subidas. Elimina alguna que no uses.`,
      );
    }
    const { data, width, height } = await cleanWebsitePhoto(input);
    const file = await this.files.store('WEBSITE', { data, contentType: 'image/jpeg' }, userId);
    return this.prisma.websitePhoto.create({
      data: { label: label.trim(), width, height, fileId: file.id },
      select: { id: true, label: true, width: true, height: true },
    });
  }

  /** Borra la foto aunque esté en uso: si muestra un rostro, hay que poder quitarla de inmediato. */
  async remove(id: string) {
    await this.files.remove(await this.fileId(id));
    this.landing.schedule();
    return { message: 'Foto eliminada.' };
  }

  async send(id: string, res: Response) {
    const { data, contentType } = await this.files.read(await this.fileId(id));
    res
      .set({
        'Content-Type': contentType,
        // Corta: una foto eliminada deja de verse pronto.
        'Cache-Control': 'public, max-age=300',
        // El panel puede estar en otro origen que la API.
        'Cross-Origin-Resource-Policy': 'cross-origin',
      })
      .send(data);
  }

  private async fileId(id: string) {
    const photo = await this.prisma.websitePhoto.findUnique({ where: { id }, select: { fileId: true } });
    if (!photo) throw new NotFoundException('La foto ya no existe.');
    return photo.fileId;
  }
}
