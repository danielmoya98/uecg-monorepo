import { ExecutionContext, ForbiddenException, INestApplication, ValidationPipe } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { AuthGuard } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { PermissionsGuard } from '../../auth/guards/permissions.guard';
import { AllExceptionsFilter } from '../../common/filters/http-exception.filter';
import { ResponseInterceptor } from '../../common/interceptors/response.interceptor';
import { DocumentsService } from '../../files/documents.service';
import { FilesService } from '../../files/files.service';
import { GuardiansController } from '../../guardians/guardians.controller';
import { GuardiansService } from '../../guardians/guardians.service';
import { PrismaService } from '../../prisma/prisma.service';
import { JustificationDocumentsService } from '../justification-documents.service';

const STUDENT = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';
const BASE = `/guardians/students/${STUDENT}/justifications`;

/** Por HTTP: subir con y sin archivo, y abrir el certificado (bytes, permiso y auditoría). */
describe('Certificado de la justificación', () => {
  let app: INestApplication;
  const guardians = { requestChildJustification: jest.fn(), assertGuardianOfStudent: jest.fn() };
  const prisma = { attendanceJustification: { findFirst: jest.fn() } };
  const files = { read: jest.fn() };
  const events = { emit: jest.fn() };
  let url: string;
  const body = { startDate: '2026-12-01', endDate: '2026-12-02', reason: 'Control médico' };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [GuardiansController],
      providers: [
        JustificationDocumentsService,
        DocumentsService,
        { provide: GuardiansService, useValue: guardians },
        { provide: PrismaService, useValue: prisma },
        { provide: FilesService, useValue: files },
        { provide: EventEmitter2, useValue: events },
      ],
    })
      .overrideGuard(AuthGuard('jwt'))
      .useValue({
        canActivate: (c: ExecutionContext) => {
          c.switchToHttp().getRequest().user = { userId: 'u1', role: 'PADRE', email: 'tutor' };
          return true;
        },
      })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication();
    // La misma configuración de main.ts
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}${BASE}`;
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    guardians.requestChildJustification.mockResolvedValue({ id: ID });
    guardians.assertGuardianOfStudent.mockResolvedValue('g1');
  });

  const sendFile = (content: string | Buffer, name: string) => {
    const form = new FormData();
    Object.entries(body).forEach(([key, value]) => form.append(key, value));
    form.append('file', new Blob([content as BlobPart]), name);
    return fetch(url, { method: 'POST', body: form });
  };
  const open = () => fetch(`${url}/${ID}/document`);

  it('una app anterior sigue enviando JSON sin archivo', async () => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    expect(res.status).toBe(201);
    expect(guardians.requestChildJustification).toHaveBeenCalledWith('u1', STUDENT, expect.objectContaining(body), undefined);
  });

  it('recibe la solicitud con el archivo', async () => {
    expect((await sendFile('%PDF-1.7', 'c.pdf')).status).toBe(201);
    expect(guardians.requestChildJustification.mock.calls[0][3].toString()).toBe('%PDF-1.7');
  });

  it('rechaza un archivo de más de 5 MB con un mensaje claro', async () => {
    const res = await sendFile(Buffer.alloc(5 * 1024 * 1024 + 1), 'c.jpg');
    expect(res.status).toBe(413);
    expect((await res.json()).error.message).toContain('demasiado grande');
    expect(guardians.requestChildJustification).not.toHaveBeenCalled();
  });

  it('entrega los bytes sin envolver, sin dejar copia en caché, y lo registra', async () => {
    prisma.attendanceJustification.findFirst.mockResolvedValue({ documentFileId: 'f1' });
    files.read.mockResolvedValue({ data: Buffer.from('FOTO'), contentType: 'image/jpeg' });
    const res = await open();
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(await res.text()).toBe('FOTO');
    expect(prisma.attendanceJustification.findFirst.mock.calls[0][0].where).toEqual({ id: ID, enrollment: { studentId: STUDENT } });
    expect(events.emit).toHaveBeenCalledWith('system.audit.log', expect.objectContaining({ userId: 'u1', action: 'JUSTIFICATION_DOCUMENT_OPEN' }));
  });

  it('a quien no es su tutor no se le entrega nada', async () => {
    guardians.assertGuardianOfStudent.mockRejectedValue(new ForbiddenException('No tienes vinculación.'));
    expect((await open()).status).toBe(403);
    expect(files.read).not.toHaveBeenCalled();
    expect(events.emit).not.toHaveBeenCalled();
  });

  it('sin certificado responde 404 y no registra una apertura', async () => {
    prisma.attendanceJustification.findFirst.mockResolvedValue({ documentFileId: null });
    const res = await open();
    expect(res.status).toBe(404);
    expect((await res.json()).error.message).toBe('Esta justificación no tiene certificado.');
    expect(events.emit).not.toHaveBeenCalled();
  });
});
