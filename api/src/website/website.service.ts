import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../../prisma/generated/client';
import {
  WEBSITE_AVATARS,
  WEBSITE_DEFAULTS,
  WEBSITE_LIMITS,
  WEBSITE_PHOTO_IDS,
  WEBSITE_PHOTOS,
  WEBSITE_SECTIONS,
  WEBSITE_SPOTS,
  WebsiteSectionKey,
} from './website.constants';
import { LandingRebuildService } from './landing-rebuild.service';

type Dated = { date: string };
type WithPhotos = { photo?: string | null; photos?: string[] };

/** Fotos que usa una sección. */
function photosIn(key: WebsiteSectionKey, data: any): string[] {
  if (key === 'photos') return Object.values(data as Record<string, string>);
  if (key !== 'notices' && key !== 'activities') return [];
  return data.items.flatMap((x: WithPhotos) => [x.photo, ...(x.photos ?? [])]).filter(Boolean);
}

/** Una foto eliminada desaparece de la landing en el acto, sin volver a editar cada sección. */
function withoutMissing(key: WebsiteSectionKey, data: any, known: Set<string>): unknown {
  if (key === 'photos')
    return Object.fromEntries(WEBSITE_SPOTS.map((s) => [s.id, known.has(data[s.id]) ? data[s.id] : s.photo]));
  if (key !== 'notices' && key !== 'activities') return data;
  return {
    items: data.items.map((x: WithPhotos) => ({
      ...x,
      photo: x.photo && known.has(x.photo) ? x.photo : null,
      ...(x.photos ? { photos: x.photos.filter((id) => known.has(id)) } : {}),
    })),
  };
}

/** Ordena para que la landing no dependa del orden en que se cargó el formulario. */
function normalize(key: WebsiteSectionKey, data: any): unknown {
  if (key === 'notices') {
    // El más reciente primero: es el destacado de la landing.
    const items = [...data.items].sort((a: Dated, b: Dated) => b.date.localeCompare(a.date));
    return { items: items.map((n: any) => ({ ...n, photo: n.photo ?? null })) };
  }
  if (key === 'history') {
    // De lo más antiguo a lo más nuevo; en el mismo año se respeta el orden del panel.
    return { items: [...data.items].sort((a: { year: string }, b: { year: string }) => a.year.localeCompare(b.year)) };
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
  async content() {
    const [rows, uploaded] = await Promise.all([this.prisma.websiteSection.findMany(), this.uploaded()]);
    return {
      ...this.sections(rows, uploaded),
      // Medidas y descripción de las fotos subidas: la landing las necesita para maquetar.
      uploadedPhotos: Object.fromEntries(uploaded.map(({ id, ...photo }) => [id, photo])),
    };
  }

  private uploaded() {
    return this.prisma.websitePhoto.findMany({
      select: { id: true, label: true, width: true, height: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  private sections(rows: { key: string; data: unknown }[], uploaded: { id: string }[]) {
    const saved = new Map(rows.map((r) => [r.key, r.data]));
    const known = new Set([...WEBSITE_PHOTO_IDS, ...uploaded.map((p) => p.id)]);
    return Object.fromEntries(
      WEBSITE_SECTIONS.map((k) => [k, saved.has(k) ? withoutMissing(k, saved.get(k), known) : WEBSITE_DEFAULTS[k]]),
    ) as Record<WebsiteSectionKey, unknown>;
  }

  /** Lo que necesita el panel: contenido, quién editó cada sección y los catálogos. */
  async admin() {
    const [rows, uploaded] = await Promise.all([this.prisma.websiteSection.findMany(), this.uploaded()]);
    const userIds = [...new Set(rows.map((r) => r.updatedById).filter((x): x is string => !!x))];
    const users = userIds.length
      ? await this.prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, fullName: true } })
      : [];
    const names = new Map(users.map((u) => [u.id, u.fullName]));
    const byKey = new Map(rows.map((r) => [r.key, r]));

    return {
      sections: this.sections(rows, uploaded),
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
      uploadedPhotos: uploaded,
      spots: WEBSITE_SPOTS.map(({ id, label }) => ({ id, label })),
      avatars: WEBSITE_AVATARS,
      limits: WEBSITE_LIMITS,
    };
  }

  async save(key: WebsiteSectionKey, data: object, userId: string) {
    const { opens, closes } = data as { opens?: string | null; closes?: string | null };
    if (opens && closes && closes < opens) {
      throw new BadRequestException('Las inscripciones no pueden cerrar antes de empezar.');
    }
    const used = photosIn(key, data).filter((id) => !WEBSITE_PHOTO_IDS.includes(id));
    if (used.length) {
      const found = await this.prisma.websitePhoto.count({ where: { id: { in: used } } });
      if (found < new Set(used).size) {
        throw new BadRequestException('Una de las fotos ya no existe. Elige otra del catálogo.');
      }
    }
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
