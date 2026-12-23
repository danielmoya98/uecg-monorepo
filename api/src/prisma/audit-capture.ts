import { AsyncLocalStorage } from 'node:async_hooks';

import { Logger } from '@nestjs/common';

import { EncryptionService } from '../common/services/encryption.service';

/**
 * Modo auditor: guarda el antes y el después de los datos importantes.
 *
 * El interceptor de auditoría abre un `changeStore` por petición y `withAuditCapture` anota en
 * él cada escritura confirmada. Sin petición (cron, arranque) no se lee ni se anota nada.
 */
export interface FieldChange {
  field: string;
  before?: unknown;
  after?: unknown;
  /** Dato delicado: consta que cambió, nunca su valor. */
  masked?: true;
}

export type ChangeOperation = 'CREATE' | 'UPDATE' | 'DELETE';
type Row = Record<string, unknown>;

export interface ChangeDraft {
  entity: string;
  entityId: string;
  operation: ChangeOperation;
  diff: FieldChange[];
  /** Fila cambiada: de aquí se resuelven el estudiante y la etiqueta. No se guarda. */
  row: Row;
}

export const changeStore = new AsyncLocalStorage<{ changes: ChangeDraft[] }>();

interface ModelConfig {
  entity: string;
  /** Campos internos o que cambian solos. */
  ignore?: string[];
  masked?: string[];
  /** Cifrados con IV aleatorio: se comparan descifrados y nunca se muestran. */
  encrypted?: string[];
  /** También se anota el alta (las demás altas salen de su propia tabla en el historial). */
  logCreate?: boolean;
}

const ALWAYS_IGNORED = [
  'id', 'createdAt', 'updatedAt', 'studentId', 'guardianId', 'enrollmentId', 'academicYearId', 'teacherAssignmentId', 'trimesterId',
];

const MODELS: Record<string, ModelConfig> = {
  student: {
    entity: 'Student',
    ignore: ['ci', 'qrTokenVersion', 'hasActiveQr'],
    masked: [
      'ciHash', 'hasDisability', 'disabilityCode', 'disabilityType', 'disabilityDegree', 'disabilityRegistry', 'disabilityOrigin',
      'hasAutism', 'autismType', 'learningDisabilityStatus', 'learningDisabilityTypes', 'learningSupportLocation', 'learningSupportOther',
    ],
  },
  guardian: { entity: 'Guardian', ignore: ['ci'], masked: ['ciHash'] },
  studentGuardian: { entity: 'StudentGuardian', ignore: ['registeredAt'], logCreate: true },
  enrollment: {
    entity: 'Enrollment',
    ignore: ['statusChangedAt', 'promotionDate', 'rudeUpdateCount', 'sourceEnrollmentId'],
  },
  rudeRecord: { entity: 'RudeRecord', masked: ['medicalVisits', 'healthCenterVisits'] },
  grade: { entity: 'Grade', ignore: ['lastModifiedById', 'lastModifiedAt'], logCreate: true },
  attendanceRecord: {
    entity: 'AttendanceRecord',
    ignore: ['classPeriodId', 'date', 'method', 'timestamp', 'markedById', 'justificationId'],
    masked: ['justification'],
  },
  disciplinaryRecord: { entity: 'DisciplinaryRecord', ignore: ['reportedById'] },
  // Privada: consta quién y cuándo, nunca lo que dice.
  studentObservation: { entity: 'StudentObservation', ignore: ['authorId', 'subjectId', 'editedAt'], masked: ['kind', 'text'], logCreate: true },
  parentCitation: { entity: 'ParentCitation', ignore: ['issuedById', 'disciplinaryRecordId', 'citationNumber'] },
  user: {
    entity: 'User',
    ignore: [
      'ci', 'requiresPasswordChange', 'setupGuide', 'lastLoginAt', 'institutionId', 'resetCode', 'resetCodeExpiresAt',
      'resetCodeAttempts', 'failedLoginAttempts', 'lockoutUntil',
    ],
    masked: ['ciHash', 'password', 'recoveryEmail'],
    encrypted: ['phone', 'address'],
  },
};

const OPERATIONS = new Set(['create', 'update', 'updateMany', 'upsert', 'delete', 'deleteMany']);
const MAX_TEXT = 500;
const logger = new Logger('ModoAuditor');
const encryption = new EncryptionService();

const normalize = (value: unknown): unknown => {
  if (value instanceof Date) return value.toISOString();
  if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) return null;
  return value;
};
const readable = (value: unknown) =>
  typeof value === 'string' && value.length > MAX_TEXT ? `${value.slice(0, MAX_TEXT)}…` : value;

/** Campos que cambiaron entre dos versiones de una fila (`null` = no existía o ya no existe). */
export function diffRows(model: string, before: Row | null, after: Row | null): FieldChange[] {
  const config = MODELS[model];
  const diff: FieldChange[] = [];
  for (const field of Object.keys(before ?? after ?? {})) {
    if (ALWAYS_IGNORED.includes(field) || config.ignore?.includes(field)) continue;
    const encrypted = config.encrypted?.includes(field);
    const read = (row: Row | null) => {
      const value = normalize(row?.[field]);
      return encrypted && typeof value === 'string' ? encryption.decrypt(value) : value;
    };
    const was = read(before);
    const is = read(after);
    if (JSON.stringify(was) === JSON.stringify(is)) continue;
    // En un alta, los objetos son relaciones incluidas en la respuesta, no columnas.
    const sample = Array.isArray(is) ? (is as unknown[])[0] : is;
    if (!before && typeof sample === 'object') continue;

    if (encrypted || config.masked?.includes(field)) {
      if (before && after) diff.push({ field: field === 'ciHash' ? 'ci' : field, masked: true });
      continue;
    }
    diff.push({ field, before: readable(was), after: readable(is) });
  }
  return diff;
}

type Delegate = Record<string, (args: any) => Promise<any>>;
type Client = Record<string, any>;

const idOf = (row: Row): string | null =>
  typeof row.id === 'string'
    ? row.id
    : typeof row.studentId === 'string' && typeof row.guardianId === 'string'
      ? `${row.studentId}:${row.guardianId}`
      : null;
const whereRow = (row: Row) =>
  typeof row.id === 'string' ? { id: row.id } : { studentId: row.studentId, guardianId: row.guardianId };

/**
 * Una escritura anotada. Como las de Prisma, no empieza hasta que se espera, y por eso también
 * puede ir dentro de `$transaction([...])`.
 */
class AuditedWrite implements PromiseLike<any> {
  private started?: Promise<any>;
  readonly [Symbol.toStringTag] = 'PrismaPromise';

  constructor(
    private readonly client: Client,
    private readonly model: string,
    private readonly operation: string,
    private readonly args: any,
    private readonly sink: (changes: ChangeDraft[]) => void,
  ) {}

  private get delegate(): Delegate {
    return this.client[this.model] as Delegate;
  }

  /** La operación original, sin anotar. */
  raw() {
    return this.delegate[this.operation](this.args);
  }

  /** Filas antes del cambio, o `null` si no se pudieron leer: auditar nunca impide guardar. */
  async before(): Promise<Row[] | null> {
    try {
      if (this.operation === 'create') return [];
      if (this.operation.endsWith('Many')) return (await this.delegate.findMany({ where: this.args?.where })) as Row[];
      const row = (await this.delegate.findUnique({ where: this.args.where })) as Row | null;
      return row ? [row] : [];
    } catch (error) {
      logger.warn(`No se leyó el valor anterior de ${this.model}: ${(error as Error).message}`);
      return null;
    }
  }

  async record(before: Row[] | null, result: any) {
    if (!before) return;
    try {
      const after = await this.after(before, result);
      const pairs: [Row | null, Row | null][] = before.length
        ? before.map((row) => [row, after.get(idOf(row)) ?? null])
        : [...after.values()].map((row) => [null, row]);
      const config = MODELS[this.model];
      const changes: ChangeDraft[] = [];
      for (const [was, is] of pairs) {
        // Ya no está, pero no la borró esta operación: no hay nada que afirmar.
        if (was && !is && !this.operation.startsWith('delete')) continue;
        if (!was && !config.logCreate) continue;
        const row = (is ?? was)!;
        const entityId = idOf(row);
        const diff = diffRows(this.model, was, is);
        if (!entityId || (was && is && diff.length === 0)) continue;
        changes.push({ entity: config.entity, entityId, operation: !was ? 'CREATE' : is ? 'UPDATE' : 'DELETE', diff, row });
      }
      if (changes.length) this.sink(changes);
    } catch (error) {
      logger.warn(`No se anotó el cambio de ${this.model}: ${(error as Error).message}`);
    }
  }

  /** Filas después del cambio, por id. */
  private async after(before: Row[], result: any): Promise<Map<string | null, Row>> {
    let rows: Row[] = [];
    if (!this.operation.startsWith('delete')) {
      if (this.operation !== 'updateMany' && result && !this.args?.select && !this.args?.omit) {
        rows = [result as Row];
      } else if (before.length) {
        const ids = before.map((row) => row.id).filter(Boolean);
        rows = (await this.delegate.findMany({
          where: ids.length === before.length ? { id: { in: ids } } : { OR: before.map(whereRow) },
        })) as Row[];
      } else if (this.operation === 'upsert') {
        const row = (await this.delegate.findUnique({ where: this.args.where })) as Row | null;
        if (row) rows = [row];
      } else if (result && idOf(result as Row)) {
        rows = (await this.delegate.findMany({ where: whereRow(result as Row) })) as Row[];
      }
    }
    return new Map(rows.map((row) => [idOf(row), row]));
  }

  private async run() {
    const before = await this.before();
    const result = await this.raw();
    await this.record(before, result);
    return result;
  }

  then<A = any, B = never>(
    ok?: ((value: any) => A | PromiseLike<A>) | null,
    fail?: ((reason: any) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    this.started ??= this.run();
    return this.started.then(ok, fail);
  }
  catch<B = never>(fail?: ((reason: any) => B | PromiseLike<B>) | null) {
    return this.then(undefined, fail);
  }
  finally(done?: (() => void) | null) {
    this.started ??= this.run();
    return this.started.finally(done);
  }
}

/** Envuelve un cliente de Prisma (o el `tx` de una transacción) para anotar sus escrituras. */
export function withAuditCapture<T extends object>(
  client: T,
  sink: (changes: ChangeDraft[]) => void = (changes) => changeStore.getStore()?.changes.push(...changes),
): T {
  const target = client as Client;
  const delegates = new Map<string, unknown>();

  const delegateFor = (model: string) => {
    if (!delegates.has(model)) {
      delegates.set(
        model,
        new Proxy(target[model] as object, {
          get: (delegate, operation) => {
            const original = Reflect.get(delegate, operation) as unknown;
            if (typeof operation !== 'string' || !OPERATIONS.has(operation)) return original;
            return (args: unknown) =>
              changeStore.getStore()
                ? new AuditedWrite(target, model, operation, args, sink)
                : (original as (a: unknown) => unknown)(args);
          },
        }),
      );
    }
    return delegates.get(model);
  };

  const transaction = async (work: unknown, options?: unknown) => {
    if (typeof work === 'function') {
      // Lo anotado solo vale si la transacción se confirma.
      const pending: ChangeDraft[] = [];
      const result = await target.$transaction(
        (tx: object) => (work as (t: object) => unknown)(withAuditCapture(tx, (changes) => pending.push(...changes))),
        options,
      );
      if (pending.length) sink(pending);
      return result;
    }
    const steps = work as unknown[];
    const before = await Promise.all(steps.map((step) => (step instanceof AuditedWrite ? step.before() : null)));
    const results = (await target.$transaction(
      steps.map((step) => (step instanceof AuditedWrite ? step.raw() : step)),
      options,
    )) as unknown[];
    await Promise.all(steps.map((step, i) => (step instanceof AuditedWrite ? step.record(before[i], results[i]) : null)));
    return results;
  };

  return new Proxy(client, {
    get: (_target, prop) => {
      if (prop === '$transaction') return transaction;
      if (typeof prop === 'string' && Object.hasOwn(MODELS, prop) && target[prop]) return delegateFor(prop);
      const value = Reflect.get(target, prop) as unknown;
      return typeof prop === 'string' && prop.startsWith('$') && typeof value === 'function'
        ? (value as (...a: unknown[]) => unknown).bind(target)
        : value;
    },
  });
}
