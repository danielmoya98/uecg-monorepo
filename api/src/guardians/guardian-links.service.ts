import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EncryptionService } from '../common/services/encryption.service';
import {
  CreateGuardianLinkDto,
  UpdateGuardianLinkDto,
} from './dto/guardian-link.dto';
import { everyWordIn } from '../common/helpers/search-words';

const guardianSelect = {
  id: true,
  names: true,
  lastNamePaterno: true,
  lastNameMaterno: true,
  phone: true,
  user: { select: { id: true, email: true } },
} as const;

@Injectable()
export class GuardianLinksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  /** El teléfono del tutor se guarda cifrado (AES): nunca se devuelve tal cual. */
  private phoneOf(raw: string | null): string | null {
    return raw ? this.encryption.decrypt(raw) : null;
  }

  private async assertStudent(studentId: string) {
    const student = await this.prisma.student.findUnique({
      where: { id: studentId },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Estudiante no encontrado');
  }

  async list(studentId: string) {
    await this.assertStudent(studentId);
    const links = await this.prisma.studentGuardian.findMany({
      where: { studentId },
      include: { guardian: { select: guardianSelect } },
      orderBy: { relationship: 'asc' },
    });
    return links.map((l) => ({
      guardianId: l.guardianId,
      relationship: l.relationship,
      canPickUp: l.canPickUp,
      pickupNotes: l.pickupNotes,
      guardian: {
        id: l.guardian.id,
        fullName: [
          l.guardian.names,
          l.guardian.lastNamePaterno,
          l.guardian.lastNameMaterno,
        ]
          .filter(Boolean)
          .join(' '),
        phone: this.phoneOf(l.guardian.phone),
        hasAppAccount: !!l.guardian.user,
      },
    }));
  }

  async searchGuardians(q: string) {
    const term = (q ?? '').trim();
    if (term.length < 2) return [];
    const toResult = (g: {
      id: string;
      names: string;
      lastNamePaterno: string | null;
      lastNameMaterno: string | null;
      phone: string | null;
      user: { id: string; email: string } | null;
    }) => ({
      id: g.id,
      fullName: [g.names, g.lastNamePaterno, g.lastNameMaterno].filter(Boolean).join(' '),
      phone: this.phoneOf(g.phone),
      hasAppAccount: !!g.user,
    });

    // Búsqueda por teléfono: el dato está cifrado, así que se compara ya descifrado.
    const digits = term.replace(/\D/g, '');
    if (digits.length >= 3 && digits.length === term.replace(/[\s+()-]/g, '').length) {
      const withPhone = await this.prisma.guardian.findMany({
        where: { phone: { not: null } },
        select: guardianSelect,
      });
      return withPhone
        .map(toResult)
        .filter((g) => (g.phone ?? '').replace(/\D/g, '').includes(digits))
        .slice(0, 15);
    }

    const rows = await this.prisma.guardian.findMany({
      where: everyWordIn(term, (w) => [
        { names: { contains: w, mode: 'insensitive' as const } },
        { lastNamePaterno: { contains: w, mode: 'insensitive' as const } },
        { lastNameMaterno: { contains: w, mode: 'insensitive' as const } },
      ]),
      select: guardianSelect,
      take: 15,
    });
    return rows.map(toResult);
  }

  async create(studentId: string, dto: CreateGuardianLinkDto) {
    await this.assertStudent(studentId);
    const guardian = await this.prisma.guardian.findUnique({
      where: { id: dto.guardianId },
      select: { id: true },
    });
    if (!guardian) throw new NotFoundException('Tutor no encontrado');

    const exists = await this.prisma.studentGuardian.findUnique({
      where: {
        studentId_guardianId: { studentId, guardianId: dto.guardianId },
      },
    });
    if (exists)
      throw new ConflictException('Este tutor ya está vinculado al estudiante');

    return this.prisma.studentGuardian.create({
      data: {
        studentId,
        guardianId: dto.guardianId,
        relationship: dto.relationship,
        canPickUp: dto.canPickUp ?? true,
        pickupNotes: dto.pickupNotes?.trim() || null,
      },
    });
  }

  async update(
    studentId: string,
    guardianId: string,
    dto: UpdateGuardianLinkDto,
  ) {
    const key = { studentId_guardianId: { studentId, guardianId } };
    const link = await this.prisma.studentGuardian.findUnique({ where: key });
    if (!link) throw new NotFoundException('Vínculo no encontrado');
    return this.prisma.studentGuardian.update({
      where: key,
      data: {
        ...(dto.relationship !== undefined && {
          relationship: dto.relationship,
        }),
        ...(dto.canPickUp !== undefined && { canPickUp: dto.canPickUp }),
        ...(dto.pickupNotes !== undefined && {
          pickupNotes: dto.pickupNotes.trim() || null,
        }),
      },
    });
  }

  async remove(studentId: string, guardianId: string) {
    const key = { studentId_guardianId: { studentId, guardianId } };
    const link = await this.prisma.studentGuardian.findUnique({ where: key });
    if (!link) throw new NotFoundException('Vínculo no encontrado');
    const total = await this.prisma.studentGuardian.count({
      where: { studentId },
    });
    if (total <= 1)
      throw new BadRequestException(
        'El estudiante debe conservar al menos un tutor vinculado',
      );
    await this.prisma.studentGuardian.delete({ where: key });
    return { removed: true };
  }
}
