import { readdirSync } from 'fs';
import { join } from 'path';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { WebsiteService } from '../website.service';
import { LANDING_REBUILD_DELAY_MS, LandingRebuildService } from '../landing-rebuild.service';
import { WEBSITE_DEFAULTS, WEBSITE_PHOTO_IDS } from '../website.constants';
import {
  WebsiteActivitiesDto,
  WebsiteAdmissionsDto,
  WebsiteHistoryDto,
  WebsiteContactDto,
  WebsiteNoticesDto,
  WebsiteTestimonialsDto,
} from '../dto/website.dto';
import { ROLE_DEFAULTS_BY_NAME } from '../../auth/constants/role-defaults.constant';
import { SystemPermissions } from '../../auth/constants/permissions.constant';
import { classifyAudit } from '../../audit/audit-classifier';

describe('WebsiteService', () => {
  let prisma: any;
  let service: WebsiteService;
  let landing: { schedule: jest.Mock };

  beforeEach(() => {
    prisma = {
      websiteSection: {
        findMany: jest.fn().mockResolvedValue([]),
        upsert: jest.fn().mockImplementation(({ create }) => ({ ...create, updatedAt: new Date('2026-12-02') })),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      websitePhoto: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(0) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: 'u1', fullName: 'Julieta Arciénaga' }]) },
    };
    landing = { schedule: jest.fn() };
    service = new WebsiteService(prisma, landing as any);
  });

  it('publica el contenido provisional de las secciones que nunca se editaron', async () => {
    prisma.websiteSection.findMany.mockResolvedValue([
      { key: 'contact', data: { whatsapp: '59171234567', days: 'Lunes a viernes', hours: '8:00 a 12:00' } },
    ]);
    const content = await service.content();
    expect(content.contact).toEqual({ whatsapp: '59171234567', days: 'Lunes a viernes', hours: '8:00 a 12:00' });
    expect(content.notices).toBe(WEBSITE_DEFAULTS.notices);
    expect(Object.keys(content)).toEqual(['contact', 'history', 'notices', 'activities', 'achievements', 'testimonials', 'calendar', 'admissions', 'photos', 'uploadedPhotos']);
  });

  it('una foto eliminada desaparece de donde se usaba, sin reeditar las secciones', async () => {
    prisma.websitePhoto.findMany.mockResolvedValue([{ id: 'viva', label: 'Fachada', width: 1600, height: 900 }]);
    prisma.websiteSection.findMany.mockResolvedValue([
      { key: 'notices', data: { items: [{ title: 'A', photo: 'borrada' }, { title: 'B', photo: 'viva' }] } },
      { key: 'activities', data: { items: [{ title: 'C', photo: 'deportes', photos: ['borrada', 'viva'] }] } },
      { key: 'photos', data: { aerea: 'viva', direccion: 'borrada' } },
    ]);
    const content: any = await service.content();
    expect(content.notices.items.map((n: any) => n.photo)).toEqual([null, 'viva']);
    expect(content.activities.items[0].photos).toEqual(['viva']);
    expect(content.photos.aerea).toBe('viva');
    expect(content.photos.direccion).toBe('director');
    expect(content.uploadedPhotos).toEqual({ viva: { label: 'Fachada', width: 1600, height: 900 } });
  });

  it('inscripciones: sin fechas se guarda, pero no con el cierre antes del inicio', async () => {
    const base = { year: 2027, requirements: [], steps: [] };
    await expect(service.save('admissions', { ...base, opens: null, closes: null }, 'u1')).resolves.toBeDefined();
    await expect(
      service.save('admissions', { ...base, opens: '2027-01-29', closes: '2027-01-11' }, 'u1'),
    ).rejects.toThrow('cerrar antes de empezar');
    expect(await validate(plainToInstance(WebsiteAdmissionsDto, WEBSITE_DEFAULTS.admissions))).toEqual([]);
    expect(await validate(plainToInstance(WebsiteAdmissionsDto, { ...base, opens: 'pronto' }))).toHaveLength(1);
  });

  it('historia: ordena los hitos por año y rechaza un año incompleto', async () => {
    const m = (year: string, title: string) => ({ year, title, text: 'x' });
    await service.save('history', { items: [m('2026', 'C'), m('2022', 'A'), m('2026', 'D')] }, 'u1');
    const saved = prisma.websiteSection.upsert.mock.calls[0][0].create.data;
    expect(saved.items.map((i: any) => i.title)).toEqual(['A', 'C', 'D']);
    expect(await validate(plainToInstance(WebsiteHistoryDto, WEBSITE_DEFAULTS.history))).toEqual([]);
    expect(await validate(plainToInstance(WebsiteHistoryDto, { items: [m('22', 'A')] }))).toHaveLength(1);
  });

  it('no guarda una sección con una foto que no existe', async () => {
    const item = { title: 'A', when: 'x', text: 'y', photo: 'deportes', photos: ['inventada'] };
    await expect(service.save('activities', { items: [item] }, 'u1')).rejects.toThrow('ya no existe');
    prisma.websitePhoto.count.mockResolvedValue(1);
    await expect(service.save('activities', { items: [item] }, 'u1')).resolves.toBeDefined();
  });

  it('el contenido provisional solo usa fotos de muestra', async () => {
    const content: any = await service.content();
    const ids = [
      ...content.notices.items.map((n: any) => n.photo),
      ...content.activities.items.map((a: any) => a.photo),
      ...Object.values(content.photos),
    ].filter(Boolean);
    expect(ids.filter((id) => !WEBSITE_PHOTO_IDS.includes(id))).toEqual([]);
    // Cada muestra existe en la landing.
    const files = readdirSync(join(__dirname, '../../../../landing/src/assets/photos')).map((f) => f.replace('.webp', ''));
    expect(WEBSITE_PHOTO_IDS.filter((id) => !files.includes(id))).toEqual([]);
  });

  it('el panel ve quién editó cada sección y cuáles siguen con el contenido provisional', async () => {
    const updatedAt = new Date('2026-12-01');
    prisma.websiteSection.findMany.mockResolvedValue([{ key: 'notices', data: { items: [] }, updatedById: 'u1', updatedAt }]);
    const admin = await service.admin();
    expect(admin.meta.notices).toEqual({ customized: true, updatedAt, updatedBy: 'Julieta Arciénaga' });
    expect(admin.meta.contact).toEqual({ customized: false, updatedAt: null, updatedBy: null });
    expect(admin.sections.notices).toEqual({ items: [] });
    expect(admin.photos.length).toBeGreaterThan(0);
  });

  it('guarda los comunicados del más reciente al más antiguo y sin foto como null', async () => {
    await service.save(
      'notices',
      {
        items: [
          { date: '2026-10-01', tag: 'A', title: 'Viejo', text: 'x' },
          { date: '2026-11-20', tag: 'B', title: 'Nuevo', text: 'y', photo: 'reunion' },
        ],
      },
      'u1',
    );
    const saved = prisma.websiteSection.upsert.mock.calls[0][0];
    expect(saved.create.data.items.map((n: any) => n.title)).toEqual(['Nuevo', 'Viejo']);
    expect(saved.create.data.items[1].photo).toBeNull();
    expect(saved.create.updatedById).toBe('u1');
  });

  it('ordena las fechas del calendario de enero a diciembre', async () => {
    await service.save(
      'calendar',
      { year: 2026, dates: [{ date: '2026-12-03', title: 'Clausura', text: '.' }, { date: '2026-02-01', title: 'Inicio', text: '.' }] },
      'u1',
    );
    expect(prisma.websiteSection.upsert.mock.calls[0][0].update.data.dates.map((d: any) => d.title)).toEqual(['Inicio', 'Clausura']);
  });

  it('restablecer una sección borra lo guardado y devuelve el contenido provisional', async () => {
    const r = await service.reset('testimonials');
    expect(prisma.websiteSection.deleteMany).toHaveBeenCalledWith({ where: { key: 'testimonials' } });
    expect(r.data).toBe(WEBSITE_DEFAULTS.testimonials);
  });

  it('guardar o restablecer pide volver a publicar la landing', async () => {
    await service.save('contact', { whatsapp: '59170000000', days: 'L-V', hours: '8-12' }, 'u1');
    await service.reset('testimonials');
    expect(landing.schedule).toHaveBeenCalledTimes(2);
  });
});

describe('LandingRebuildService', () => {
  const realFetch = global.fetch;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    jest.useFakeTimers();
    fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock as any;
  });

  afterEach(() => {
    jest.useRealTimers();
    global.fetch = realFetch;
    delete process.env.LANDING_DEPLOY_HOOK_URL;
  });

  it('sin deploy hook (ejecución local) no llama a nada', () => {
    const svc = new LandingRebuildService();
    svc.schedule();
    jest.advanceTimersByTime(LANDING_REBUILD_DELAY_MS);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('agrupa varios guardados seguidos en una sola publicación', () => {
    process.env.LANDING_DEPLOY_HOOK_URL = 'https://hooks.example/deploy';
    const svc = new LandingRebuildService();
    svc.schedule();
    jest.advanceTimersByTime(LANDING_REBUILD_DELAY_MS - 1000);
    svc.schedule();
    svc.schedule();
    expect(fetchMock).not.toHaveBeenCalled();
    jest.advanceTimersByTime(LANDING_REBUILD_DELAY_MS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('https://hooks.example/deploy', expect.objectContaining({ method: 'POST' }));
  });

  it('si el hook falla no lanza error', async () => {
    process.env.LANDING_DEPLOY_HOOK_URL = 'https://hooks.example/deploy';
    fetchMock.mockRejectedValue(new Error('sin red'));
    const svc = new LandingRebuildService();
    svc.schedule();
    jest.advanceTimersByTime(LANDING_REBUILD_DELAY_MS);
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Validación del sitio web', () => {
  const errors = async (cls: any, body: object) => (await validate(plainToInstance(cls, body))).length;

  it('el contenido provisional pasa su propia validación', async () => {
    expect(await errors(WebsiteContactDto, WEBSITE_DEFAULTS.contact as object)).toBe(0);
    expect(await errors(WebsiteNoticesDto, WEBSITE_DEFAULTS.notices as object)).toBe(0);
    expect(await errors(WebsiteActivitiesDto, WEBSITE_DEFAULTS.activities as object)).toBe(0);
    expect(await errors(WebsiteTestimonialsDto, WEBSITE_DEFAULTS.testimonials as object)).toBe(0);
  });

  it('rechaza un WhatsApp con «+» o espacios', async () => {
    expect(await errors(WebsiteContactDto, { whatsapp: '+591 7000 0000', days: 'L a V', hours: '8 a 12' })).toBe(1);
  });

  it('limita la cantidad de testimonios', async () => {
    const one = { quote: 'Q', name: 'N', who: 'W', avatar: 'woman' };
    expect(await errors(WebsiteTestimonialsDto, { items: Array(7).fill(one) })).toBe(1);
  });
});

describe('Permiso del sitio web', () => {
  it('lo tiene Dirección y la plantilla de Secretaría, no Regencia ni docentes', () => {
    const has = (role: string) => {
      const p = ROLE_DEFAULTS_BY_NAME.get(role)!.permissions;
      return p === 'ALL' || p.includes(SystemPermissions.MANAGE_ALL_WEBSITE);
    };
    expect(has('SUPER_ADMIN')).toBe(true);
    expect(has('DIRECTOR')).toBe(true);
    expect(has('SECRETARIA')).toBe(true);
    expect(has('REGENTE')).toBe(false);
    expect(has('DOCENTE')).toBe(false);
    expect(has('PORTERO')).toBe(false);
  });

  it('la auditoría registra los cambios del sitio web', () => {
    expect(classifyAudit('PUT', '/api/v1/website/notices').action).toBe('WEBSITE_UPDATE');
    expect(classifyAudit('DELETE', '/api/v1/website/notices').action).toBe('WEBSITE_RESET');
  });
});
