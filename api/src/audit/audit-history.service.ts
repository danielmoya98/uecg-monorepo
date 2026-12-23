import { Injectable } from '@nestjs/common';

import { Prisma } from '../../prisma/generated/client';
import { classroomLabel, TRIMESTER_LABEL } from '../annual-closure/closure-wizard.service';
import type { ChangeDraft, FieldChange } from '../prisma/audit-capture';
import { PrismaService } from '../prisma/prisma.service';
import type { HistoryKind, QueryHistoryDto } from './dto/query-history.dto';

/** Una línea del historial: un hecho (falta, citación…) o una acción que cambió datos. */
export interface HistoryItem {
  id: string;
  at: Date;
  kind: HistoryKind;
  title: string;
  detail?: string | null;
  actor: { name: string; role: string | null } | null;
  changes?: { id: string; entity: string; operation: string; label: string | null; diff: Prisma.JsonValue }[];
}

const PAGE = 20;

const KIND_OF: Record<string, HistoryKind> = {
  Student: 'DATA',
  Guardian: 'DATA',
  StudentGuardian: 'DATA',
  RudeRecord: 'DATA',
  User: 'DATA',
  Enrollment: 'ENROLLMENT',
  Grade: 'GRADE',
  AttendanceRecord: 'ATTENDANCE',
  DisciplinaryRecord: 'DISCIPLINE',
  ParentCitation: 'DISCIPLINE',
  StudentObservation: 'DATA',
};
const FAULT_LABEL: Record<string, string> = { LEVE: 'leve', GRAVE: 'grave', MUY_GRAVE: 'muy grave' };
const DEPARTURE_LABEL: Record<string, string> = {
  TUTOR_PICKUP: 'lo recogió su tutor',
  AUTONOMOUS: 'salió por su cuenta',
  TEMPORARY_PASS: 'con pase temporal',
  AUTHORIZED_EARLY_LEAVE: 'salida anticipada autorizada',
};

const ACTOR = { select: { fullName: true, role: { select: { name: true } } } } as const;
const CHANGE = { id: true, entity: true, operation: true, label: true, diff: true } as const;
type Person = { fullName: string; role: { name: string } | null } | null | undefined;

const actorOf = (user: Person) => (user ? { name: user.fullName, role: user.role?.name ?? null } : null);
const dayOf = (date: Date) => date.toISOString().slice(0, 10).split('-').reverse().join('/');
const fullName = (p: { names: string; lastNamePaterno: string | null; lastNameMaterno: string | null }) =>
  [p.lastNamePaterno, p.lastNameMaterno, p.names].filter(Boolean).join(' ');
const text = (value: unknown) => (typeof value === 'string' ? value : null);
const unique = (values: unknown[]) => [...new Set(values.filter((v): v is string => typeof v === 'string' && !!v))];

@Injectable()
export class AuditHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  // ======================================================
  // AL GUARDAR: estudiante, etiqueta y nombres en lugar de ids
  // ======================================================

  async describe(drafts: ChangeDraft[]): Promise<Prisma.AuditChangeCreateManyAuditLogInput[]> {
    const rowsOf = (entity: string) => drafts.filter((d) => d.entity === entity).map((d) => d.row);
    const valuesOf = (fields: string[]) =>
      unique(drafts.flatMap((d) => d.diff.filter((c) => fields.includes(c.field)).flatMap((c) => [c.before, c.after])));
    const ids = (values: unknown[]) => ({ where: { id: { in: unique(values) } } });

    const [enrollments, assignments, trimesters, periods, guardians, classrooms, roles] = await Promise.all([
      this.prisma.enrollment.findMany({ ...ids(drafts.map((d) => d.row.enrollmentId)), select: { id: true, studentId: true } }),
      this.prisma.teacherAssignment.findMany({
        ...ids(rowsOf('Grade').map((r) => r.teacherAssignmentId)),
        select: { id: true, subject: { select: { name: true } } },
      }),
      this.prisma.trimester.findMany({ ...ids(rowsOf('Grade').map((r) => r.trimesterId)), select: { id: true, name: true } }),
      this.prisma.classPeriod.findMany({ ...ids(rowsOf('AttendanceRecord').map((r) => r.classPeriodId)), select: { id: true, name: true } }),
      this.prisma.guardian.findMany({
        ...ids(rowsOf('StudentGuardian').map((r) => r.guardianId)),
        select: { id: true, names: true, lastNamePaterno: true, lastNameMaterno: true },
      }),
      this.prisma.classroom.findMany({
        ...ids(valuesOf(['classroomId', 'promotedClassroomId'])),
        select: { id: true, grade: true, section: true, level: true },
      }),
      this.prisma.role.findMany({ ...ids(valuesOf(['roleId'])), select: { id: true, name: true } }),
    ]);

    const studentOf = new Map(enrollments.map((e) => [e.id, e.studentId]));
    const subjectOf = new Map(assignments.map((a) => [a.id, a.subject.name]));
    const trimesterOf = new Map(trimesters.map((t) => [t.id, TRIMESTER_LABEL[t.name] ?? t.name]));
    const periodOf = new Map(periods.map((p) => [p.id, p.name]));
    const guardianOf = new Map(guardians.map((g) => [g.id, fullName(g)]));
    const nameOf = new Map([
      ...classrooms.map((c): [string, string] => [c.id, classroomLabel(c)]),
      ...roles.map((r): [string, string] => [r.id, r.name]),
    ]);

    const labelOf = ({ entity, row }: ChangeDraft): string | null => {
      const get = (map: Map<string, string>, field: string) => map.get(row[field] as string);
      switch (entity) {
        case 'Grade':
          return [get(subjectOf, 'teacherAssignmentId'), get(trimesterOf, 'trimesterId')].filter(Boolean).join(' · ') || null;
        case 'AttendanceRecord':
          return [row.date instanceof Date ? dayOf(row.date) : null, get(periodOf, 'classPeriodId')].filter(Boolean).join(' · ') || null;
        case 'StudentGuardian':
          return get(guardianOf, 'guardianId') ?? null;
        case 'Guardian':
          return fullName(row as Parameters<typeof fullName>[0]);
        case 'DisciplinaryRecord':
        case 'ParentCitation':
          return text(row.title);
        case 'User':
          return text(row.fullName);
        default:
          return null;
      }
    };
    const studentIdOf = ({ entity, entityId, row }: ChangeDraft): string | null => {
      if (entity === 'Student') return entityId;
      if (entity === 'User') return null;
      return text(row.studentId) ?? studentOf.get(row.enrollmentId as string) ?? null;
    };
    const named = (value: unknown) => (typeof value === 'string' ? (nameOf.get(value) ?? value) : value);

    return drafts.map((d) => ({
      entity: d.entity,
      entityId: d.entityId,
      operation: d.operation,
      studentId: studentIdOf(d),
      label: labelOf(d),
      diff: d.diff.map(
        (c): FieldChange => (c.masked ? c : { ...c, before: named(c.before), after: named(c.after) }),
      ) as unknown as Prisma.InputJsonValue,
    }));
  }

  // ======================================================
  // DETALLE DE UNA ACCIÓN
  // ======================================================

  /** Hasta 200 registros cambiados por una acción, con el nombre de cada estudiante. */
  async logChanges(auditLogId: string) {
    const where = { auditLogId };
    const [changes, total] = await Promise.all([
      this.prisma.auditChange.findMany({
        where,
        take: 200,
        orderBy: [{ entity: 'asc' }, { id: 'asc' }],
        select: { ...CHANGE, studentId: true },
      }),
      this.prisma.auditChange.count({ where }),
    ]);
    const students = await this.prisma.student.findMany({
      where: { id: { in: unique(changes.map((c) => c.studentId)) } },
      select: { id: true, names: true, lastNamePaterno: true, lastNameMaterno: true },
    });
    const nameOf = new Map(students.map((s) => [s.id, fullName(s)]));
    return { items: changes.map((c) => ({ ...c, studentName: nameOf.get(c.studentId ?? '') ?? null })), total };
  }

  // ======================================================
  // HISTORIAL
  // ======================================================

  async userHistory(userId: string, query: QueryHistoryDto) {
    const limit = query.limit ?? PAGE;
    return this.page([await this.changeItems({ entity: 'User', entityId: userId }, query, limit + 1)], limit);
  }

  /** Une los cambios anotados con los hechos que ya guardan las demás tablas, del más nuevo al más antiguo. */
  async studentHistory(studentId: string, query: QueryHistoryDto) {
    const limit = query.limit ?? PAGE;
    const take = limit + 1;
    const wants = (kind: HistoryKind) => !query.kind || query.kind === kind;
    const links = await this.prisma.studentGuardian.findMany({ where: { studentId }, select: { guardianId: true } });

    const mine: Prisma.AuditChangeWhereInput = {
      OR: [{ studentId }, { entity: 'Guardian', entityId: { in: links.map((l) => l.guardianId) } }],
      ...(query.kind && { entity: { in: Object.keys(KIND_OF).filter((e) => KIND_OF[e] === query.kind) } }),
    };

    const sources = await Promise.all([
      this.changeItems(mine, query, take),
      wants('GRADE') ? this.oldGradeItems(studentId, query, take) : [],
      wants('ENROLLMENT') ? this.enrollmentItems(studentId, query, take) : [],
      wants('ATTENDANCE') ? this.absenceItems(studentId, query, take) : [],
      wants('DISCIPLINE') ? this.incidentItems(studentId, query, take) : [],
      wants('DISCIPLINE') ? this.citationItems(studentId, query, take) : [],
      wants('DEPARTURE') ? this.departureItems(studentId, query, take) : [],
    ]);
    return this.page(sources, limit);
  }

  /** Cada fuente trae su parte ya ordenada; aquí se mezclan y se corta la página. */
  private page(sources: HistoryItem[][], limit: number) {
    const all = sources
      .flat()
      .sort((a, b) => b.at.getTime() - a.at.getTime() || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0));
    const items = all.slice(0, limit);
    const last = items[items.length - 1];
    return { items, nextCursor: all.length > limit && last ? `${last.at.toISOString()}|${last.id}` : null };
  }

  /** Condición y orden «después del cursor» sobre la fecha de cada tabla. */
  private slice(field: string, { cursor }: QueryHistoryDto, take: number) {
    const [iso, id] = cursor?.split('|') ?? [];
    return {
      after: iso ? [{ OR: [{ [field]: { lt: new Date(iso) } }, { [field]: new Date(iso), id: { lt: id } }] }] : [],
      order: { orderBy: [{ [field]: 'desc' as const }, { id: 'desc' as const }], take },
    };
  }

  private async changeItems(where: Prisma.AuditChangeWhereInput, query: QueryHistoryDto, take: number): Promise<HistoryItem[]> {
    const { after, order } = this.slice('createdAt', query, take);
    const logs = await this.prisma.auditLog.findMany({
      where: { AND: [{ changes: { some: where } }, ...after] },
      ...order,
      select: {
        id: true,
        createdAt: true,
        description: true,
        actorLabel: true,
        actorRole: true,
        user: ACTOR,
        changes: { where, orderBy: [{ entity: 'asc' }, { id: 'asc' }], take: 30, select: CHANGE },
      },
    });
    return logs.map((log) => ({
      id: log.id,
      at: log.createdAt,
      kind: KIND_OF[log.changes[0]?.entity] ?? 'DATA',
      title: log.description ?? 'Cambio de datos',
      actor: actorOf(log.user) ?? (log.actorLabel ? { name: log.actorLabel, role: log.actorRole } : null),
      changes: log.changes,
    }));
  }

  /** Notas anteriores al modo auditor: salen del registro propio de calificaciones. */
  private async oldGradeItems(studentId: string, query: QueryHistoryDto, take: number): Promise<HistoryItem[]> {
    const first = await this.prisma.auditChange.findFirst({
      where: { entity: 'Grade' },
      orderBy: { createdAt: 'asc' },
      select: { createdAt: true },
    });
    // El registro propio se escribe un instante antes que el de auditoría.
    const until = first && new Date(first.createdAt.getTime() - 5_000);
    const { after, order } = this.slice('createdAt', query, take);
    const rows = await this.prisma.gradeAudit.findMany({
      where: { AND: [{ grade: { enrollment: { studentId } } }, ...(until ? [{ createdAt: { lt: until } }] : []), ...after] },
      ...order,
      include: {
        changer: ACTOR,
        grade: {
          select: {
            trimester: { select: { name: true } },
            teacherAssignment: { select: { subject: { select: { name: true } } } },
          },
        },
      },
    });
    return rows.map((row) => {
      const was = (row.oldScores ?? {}) as Record<string, unknown>;
      const is = (row.newScores ?? {}) as Record<string, unknown>;
      const diff = Object.keys(is)
        .filter((field) => (was[field] ?? null) !== (is[field] ?? null))
        .map((field) => ({ field, before: was[field] ?? null, after: is[field] ?? null }));
      const trimester = row.grade.trimester.name;
      return {
        id: row.id,
        at: row.createdAt,
        kind: 'GRADE',
        title: row.oldScores ? 'Guardó calificaciones' : 'Registró calificaciones',
        detail: row.reason,
        actor: actorOf(row.changer),
        changes: [
          {
            id: row.id,
            entity: 'Grade',
            operation: row.oldScores ? 'UPDATE' : 'CREATE',
            label: `${row.grade.teacherAssignment.subject.name} · ${TRIMESTER_LABEL[trimester] ?? trimester}`,
            diff: diff as Prisma.JsonValue,
          },
        ],
      };
    });
  }

  private async enrollmentItems(studentId: string, query: QueryHistoryDto, take: number): Promise<HistoryItem[]> {
    const { after, order } = this.slice('date', query, take);
    const rows = await this.prisma.enrollment.findMany({
      where: { AND: [{ studentId }, ...after] },
      ...order,
      select: {
        id: true,
        date: true,
        academicYear: { select: { year: true } },
        classroom: { select: { grade: true, section: true, level: true } },
      },
    });
    return rows.map((e) => ({
      id: e.id,
      at: e.date,
      kind: 'ENROLLMENT',
      title: `Inscripción a la gestión ${e.academicYear.year}`,
      detail: classroomLabel(e.classroom),
      actor: null,
    }));
  }

  private async absenceItems(studentId: string, query: QueryHistoryDto, take: number): Promise<HistoryItem[]> {
    const { after, order } = this.slice('timestamp', query, take);
    const rows = await this.prisma.attendanceRecord.findMany({
      where: { AND: [{ status: 'ABSENT', enrollment: { studentId } }, ...after] },
      ...order,
      select: {
        id: true,
        timestamp: true,
        date: true,
        marker: ACTOR,
        classPeriod: { select: { name: true } },
        teacherAssignment: { select: { subject: { select: { name: true } } } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      at: r.timestamp,
      kind: 'ATTENDANCE',
      title: `Falta del ${dayOf(r.date)}`,
      detail: [r.classPeriod.name, r.teacherAssignment?.subject.name].filter(Boolean).join(' · '),
      actor: actorOf(r.marker),
    }));
  }

  private async incidentItems(studentId: string, query: QueryHistoryDto, take: number): Promise<HistoryItem[]> {
    const { after, order } = this.slice('createdAt', query, take);
    const rows = await this.prisma.disciplinaryRecord.findMany({
      where: { AND: [{ studentId }, ...after] },
      ...order,
      select: { id: true, createdAt: true, faultType: true, title: true, reportedBy: ACTOR },
    });
    return rows.map((r) => ({
      id: r.id,
      at: r.createdAt,
      kind: 'DISCIPLINE',
      title: `Falta ${FAULT_LABEL[r.faultType] ?? ''} en Regencia`,
      detail: r.title,
      actor: actorOf(r.reportedBy),
    }));
  }

  private async citationItems(studentId: string, query: QueryHistoryDto, take: number): Promise<HistoryItem[]> {
    const { after, order } = this.slice('createdAt', query, take);
    const rows = await this.prisma.parentCitation.findMany({
      where: { AND: [{ studentId }, ...after] },
      ...order,
      select: { id: true, createdAt: true, citationNumber: true, title: true, issuedBy: ACTOR },
    });
    return rows.map((r) => ({
      id: r.id,
      at: r.createdAt,
      kind: 'DISCIPLINE',
      title: `Citación ${r.citationNumber}`,
      detail: r.title,
      actor: actorOf(r.issuedBy),
    }));
  }

  private async departureItems(studentId: string, query: QueryHistoryDto, take: number): Promise<HistoryItem[]> {
    const { after, order } = this.slice('timestamp', query, take);
    const rows = await this.prisma.studentDeparture.findMany({
      where: { AND: [{ studentId }, ...after] },
      ...order,
      select: { id: true, timestamp: true, departureType: true, pickedUpByName: true, verifiedBy: ACTOR },
    });
    return rows.map((r) => ({
      id: r.id,
      at: r.timestamp,
      kind: 'DEPARTURE',
      title: `Salida: ${DEPARTURE_LABEL[r.departureType] ?? 'registrada'}`,
      detail: r.departureType === 'AUTONOMOUS' ? null : r.pickedUpByName,
      actor: actorOf(r.verifiedBy),
    }));
  }
}
