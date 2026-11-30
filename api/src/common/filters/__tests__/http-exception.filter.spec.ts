import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { AllExceptionsFilter, isTechnicalMessage } from '../http-exception.filter';
import { AppValidationException } from '../../exceptions/app-validation.exception';

function run(exception: unknown) {
  const json = jest.fn();
  const res: any = { status: jest.fn(() => ({ json })) };
  const req: any = { method: 'GET', url: '/api/v1/x', headers: {} };
  const host: any = {
    getType: () => 'http',
    switchToHttp: () => ({ getResponse: () => res, getRequest: () => req }),
  };
  const filter = new AllExceptionsFilter();
  (filter as any).logger = { error: jest.fn(), warn: jest.fn() };
  filter.catch(exception, host);
  return { status: res.status.mock.calls[0][0], body: json.mock.calls[0][0] };
}

describe('AllExceptionsFilter · mensajes para el usuario', () => {
  it('conserva los mensajes escritos para el usuario', () => {
    const { status, body } = run(new ConflictException('El curso ya tiene docente asignado.'));
    expect(status).toBe(409);
    expect(body.error.message).toBe('El curso ya tiene docente asignado.');
  });

  it.each([
    [new UnauthorizedException(), 401, 'Tu sesión expiró'],
    [new ForbiddenException(), 403, 'No tienes permiso'],
    [new NotFoundException('Cannot GET /api/v1/nada'), 404, 'No se encontró'],
    [new BadRequestException('Validation failed (uuid is expected)'), 400, 'La solicitud no es válida'],
    [new BadRequestException('Unexpected token } in JSON at position 10'), 400, 'La solicitud no es válida'],
    [new HttpException('ThrottlerException: Too Many Requests', 429), 429, 'demasiados intentos'],
  ])('traduce el texto por defecto de Nest (%#)', (exception, code, text) => {
    const { status, body } = run(exception);
    expect(status).toBe(code);
    expect(body.error.message.toLowerCase()).toContain(text.toLowerCase());
  });

  it('un error interno no expone su texto y lleva una referencia', () => {
    const { status, body } = run(
      new Error('Invalid `prisma.grade.findMany()` invocation: column x does not exist'),
    );
    expect(status).toBe(500);
    expect(body.error.message).toBe('Ocurrió un problema interno. Intenta de nuevo en unos minutos.');
    expect(body.error.reference).toMatch(/^[0-9A-F]{6}$/);
    expect(JSON.stringify(body)).not.toMatch(/prisma/i);
  });

  it('un error de base de datos no previsto tampoco muestra el código de Prisma', () => {
    const { status, body } = run({ code: 'P2010', message: 'Raw query failed' });
    expect(status).toBe(500);
    expect(body.error.message).not.toMatch(/P2010|base de datos \(/);
    expect(body.error.code).toBe('DATABASE_ERROR_P2010');
  });

  it('un 500 con mensaje explícito en español se respeta', () => {
    const { body } = run(new InternalServerErrorException('Error al generar el QR'));
    expect(body.error.message).toBe('Error al generar el QR');
    expect(body.error.reference).toBeDefined();
  });

  it('la validación usa el primer problema concreto como mensaje', () => {
    const { status, body } = run(
      new AppValidationException([
        { property: 'email', constraints: { isNotEmpty: 'El correo es obligatorio' } } as any,
        { property: 'password', constraints: { minLength: 'Mínimo 6 caracteres' } } as any,
      ]),
    );
    expect(status).toBe(HttpStatus.BAD_REQUEST);
    expect(body.error.message).toBe('El correo es obligatorio');
    expect(body.error.details).toHaveLength(2);
  });

  it('detecta textos técnicos', () => {
    expect(isTechnicalMessage('Forbidden resource')).toBe(true);
    expect(isTechnicalMessage('')).toBe(true);
    expect(isTechnicalMessage('No dictas materias en este curso.')).toBe(false);
  });
});
