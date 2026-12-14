import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../prisma/generated/client';
import {
  WEBSITE_AVATARS,
  WEBSITE_DEFAULTS,
  WEBSITE_LIMITS,
  WEBSITE_PHOTOS,
  WEBSITE_SECTIONS,
  WebsiteSectionKey,
} from './website.constants';
import { LandingRebuildService } from './landing-rebuild.service';

type Dated = { date: string };

/** Ordena para que la landing no dependa del orden en que se cargó el formulario. */
function normalize(key: WebsiteSectionKey, data: any): unknown {
  if (key === 'notices') {
    // El más reciente primero: es el destacado de la landing.
    const items = [...data.items].sort((a: Dated, b: Dated) => b.date.localeCompare(a.date));
    return { items: items.map((n: any) => ({ ...n, photo: n.photo ?? null })) };
  }
  if (key === 'calendar') {
    return { ...data, dates: [...data.dates].sort((a: Dated, b: Dated) => a.date.localeCompare(b.date)) };
  }
  return data;
}

@Injectable()
export class WebsiteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly landing: LandingRebuildService,
  ) {}

  /** Contenido publicado: lo guardado y, lo que no, el contenido provisional. */
  async content(): Promise<Record<WebsiteSectionKey, unknown>> {
    const rows = await this.prisma.websiteSection.findMany();
    const saved = new Map(rows.map((r) => [r.key, r.data]));
    return Object.fromEntries(
      WEBSITE_SECTIONS.map((k) => [k, saved.get(k) ?? WEBSITE_DEFAULTS[k]]),
    ) as Record<WebsiteSectionKey, unknown>;
  }

  /** Lo que necesita el panel: contenido, quién editó cada sección y los catálogos. */
  async admin() {
    const rows = await this.prisma.websiteSection.findMany();
    const userIds = [...new Set(rows.map((r) => r.updatedById).filter((x): x is string => !!x))];
    const users = userIds.length
      ? await this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, fullName: true } })
      : [];
    const names = new Map(users.map((u) => [u.id, u.fullName]));
    const byKey = new Map(rows.map((r) => [r.key, r]));

    return {
      sections: Object.fromEntries(WEBSITE_SECTIONS.map((k) => [k, byKey.get(k)?.data ?? WEBSITE_DEFAULTS[k]])),
      meta: Object.fromEntries(
        WEBSITE_SECTIONS.map((k) => {
          const r = byKey.get(k);
          return [
            k,
            r
              ? { customized: true, updatedAt: r.updatedAt, updatedBy: r.updatedById ? names.get(r.updatedById) ?? null : null }
              : { customized: false, updatedAt: null, updatedBy: null },
          ];
        }),
      ),
      photos: WEBSITE_PHOTOS,
      avatars: WEBSITE_AVATARS,
      limits: WEBSITE_LIMITS,
    };
  }

  async save(key: WebsiteSectionKey, data: object, userId: string) {
    const value = normalize(key, data) as Prisma.InputJsonValue;
    const row = await this.prisma.websiteSection.upsert({
      where: { key },
      create: { key, data: value, updatedById: userId },
      update: { data: value, updatedById: userId },
    });
    this.landing.schedule();
    return { key, data: row.data, updatedAt: row.updatedAt };
  }

  /** Vuelve una sección al contenido provisional. */
  async reset(key: WebsiteSectionKey) {
    await this.prisma.websiteSection.deleteMany({ where: { key } });
    this.landing.schedule();
    return { key, data: WEBSITE_DEFAULTS[key] };
  }
}
