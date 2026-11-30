import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/services/encryption.service';
import { Prisma } from '../../prisma/generated/client';
import {
  FIELD_BY_KEY,
  GUARDIAN_FIELDS,
  GUARDIAN_LINK_KEYS,
  guardianKey,
  toDbValue,
  type FieldChange,
  type GuardianChange,
} from './data-updates.mapper';

/** Datos ya validados y reducidos a lo que realmente cambia. */
export interface ApprovalPayload {
  patch: Record<string, string>;
  guardians: GuardianChange[];
  changes: FieldChange[];
}

@Injectable()
export class DataUpdatesTransactionService {
  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService,
  ) {}

  /** Valor de la BD para un campo (cifrado si corresponde). */
  private dbValue(key: string, value: string) {
    const def = FIELD_BY_KEY.get(key);
    if (!def) return undefined;
    const converted = toDbValue(def.kind, value);
    if (def.encrypted && typeof converted === 'string') {
      return this.encryptionService.encrypt(converted);
    }
    return converted;
  }

  // ====================================================================
  // FUSIÓN NO DESTRUCTIVA: solo se escribe lo que cambió.
  // ====================================================================
  async executeApprovalTransaction(
    requestId: string,
    studentId: string,
    enrollmentId: string,
    data: ApprovalPayload,
    reviewedById?: string,
  ) {
    return await this.prisma.$transaction(async (tx) => {
      // 0. VERIFICACIÓN DE CONCURRENCIA ATÓMICA (Optimistic Lock)
      const currentRequest = await tx.dataUpdateRequest.findUnique({
        where: { id: requestId },
      });

      if (!currentRequest || currentRequest.status !== 'PENDING') {
        throw new BadRequestException(
          'La solicitud ya no está pendiente o ya fue procesada por otro usuario.',
        );
      }

      const student = await tx.student.findUnique({
        where: { id: studentId },
        select: { id: true },
      });
      if (!student) {
        throw new NotFoundException('Estudiante no encontrado en el sistema.');
      }

      // 1. ESTUDIANTE (solo campos modificados)
      const studentData: Record<string, unknown> = {};
      const rudeData: Record<string, unknown> = {};

      for (const [key, value] of Object.entries(data.patch)) {
        const def = FIELD_BY_KEY.get(key);
        if (!def) continue; // jamás se aplica un campo fuera del catálogo
        const converted = this.dbValue(key, value);
        if (def.entity === 'student') {
          studentData[key] = converted;
          if (key === 'ci') {
            // Blind index para búsquedas y control de duplicados
            studentData.ciHash = this.encryptionService.generateCiIndex(value);
          }
        } else {
          rudeData[key] = converted;
        }
      }

      if (studentData.ciHash) {
        const duplicate = await tx.student.findFirst({
          where: { ciHash: studentData.ciHash as string, id: { not: studentId } },
          select: { id: true },
        });
        if (duplicate) {
          throw new BadRequestException(
            'El C.I. propuesto ya pertenece a otro estudiante. Verifíquelo antes de aprobar.',
          );
        }
      }

      if (Object.keys(studentData).length > 0) {
        await tx.student.update({ where: { id: studentId }, data: studentData as any });
      }

      // 2. RUDE (solo campos modificados; upsert por si aún no existía)
      if (Object.keys(rudeData).length > 0) {
        await tx.rudeRecord.upsert({
          where: { enrollmentId },
          update: rudeData as any,
          create: { enrollmentId, ...rudeData } as any,
        });
      }

      // 3. TUTORES (nuevo = alta/vínculo; existente = solo campos modificados)
      // Tutores ya vinculados, emparejados por C.I. descifrado (cubre registros
      // antiguos que no tienen blind index).
      const linked = await tx.studentGuardian.findMany({
        where: { studentId },
        include: { guardian: true },
      });
      const linkedByCi = new Map<string, (typeof linked)[number]['guardian']>();
      for (const link of linked) {
        const plain = link.guardian.ci ? this.encryptionService.decrypt(link.guardian.ci) : null;
        if (plain) linkedByCi.set(guardianKey(plain), link.guardian);
      }

      for (const tutor of data.guardians) {
        const ci = tutor.apply.ci;
        const ciHash = this.encryptionService.generateCiIndex(ci) as string;
        const ciEnc = this.encryptionService.encrypt(ci);

        const fields: Record<string, unknown> = {};
        for (const def of GUARDIAN_FIELDS) {
          if (GUARDIAN_LINK_KEYS.has(def.key)) continue; // vive en StudentGuardian
          const value = tutor.apply[def.key];
          if (!value) continue;
          const converted = toDbValue(def.kind, value) as string;
          fields[def.key] = def.encrypted ? this.encryptionService.encrypt(converted) : converted;
        }

        // El tutor puede existir ya por otro hijo: se empareja por blind index.
        const existing =
          linkedByCi.get(guardianKey(ci)) ?? (await tx.guardian.findUnique({ where: { ciHash } }));
        const guardian = existing
          ? await tx.guardian.update({
              where: { id: existing.id },
              data: { ...fields, ...(existing.ciHash ? {} : { ciHash }) } as any,
            })
          : await tx.guardian.create({
              data: { ciHash, ci: ciEnc, ...fields } as any,
            });

        const relationship = tutor.apply.relationship || undefined;
        const linkData: Record<string, unknown> = {};
        if (relationship) linkData.relationship = relationship;
        if (tutor.apply.kinship) linkData.kinship = toDbValue('text', tutor.apply.kinship);
        if (tutor.apply.registeredAt) linkData.registeredAt = toDbValue('date', tutor.apply.registeredAt);
        await tx.studentGuardian.upsert({
          where: { studentId_guardianId: { studentId, guardianId: guardian.id } },
          update: linkData,
          create: { studentId, guardianId: guardian.id, ...linkData, relationship: relationship || 'TUTOR' },
        });
      }

      // 4. CONTADOR Y ESTADO (con auditoría de lo que se cambió)
      await tx.enrollment.update({
        where: { id: enrollmentId },
        data: { rudeUpdateCount: { increment: 1 } },
      });

      // Los valores sensibles previos se guardan cifrados.
      const sensitive = (key: string, v: string | null) =>
        v && FIELD_BY_KEY.get(key)?.encrypted ? this.encryptionService.encrypt(v) : v;
      const previousSnapshot = {
        capturedAt: new Date().toISOString(),
        changes: data.changes.map((c) => ({
          key: c.key,
          label: c.label,
          from: sensitive(c.key, c.from),
          to: sensitive(c.key, c.to),
        })),
        guardians: data.guardians.map((g) => ({
          kind: g.kind,
          key: guardianKey(g.ci),
          name: g.name,
          fields: g.changes.map((c) => c.key),
        })),
      };

      return tx.dataUpdateRequest.update({
        where: { id: requestId },
        data: {
          status: 'APPROVED',
          reviewedAt: new Date(),
          reviewedById: reviewedById || null,
          previousSnapshot: previousSnapshot as unknown as Prisma.InputJsonValue,
        },
      });
    });
  }
}
