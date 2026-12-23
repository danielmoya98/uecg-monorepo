import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { Prisma, UserStatus } from '../../prisma/generated/client';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { EncryptionService } from '../common/services/encryption.service'; // 🔥 IMPORTADO
import { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { SystemPermissions } from '../auth/constants/permissions.constant';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { getAccountStanding } from '../common/account-standing';
import { InstitutionConfigService } from '../institutions/institution-config.service';
import { keepOutgoingDirectorOnClosedYears } from '../academic-years/director-snapshot';
import {
  SETUP_GUIDE_STATES,
  SETUP_GUIDE_WELCOME_KEY,
  type SetSetupGuideDto,
  type SetupGuideMap,
  type SetupGuideState,
} from './dto/setup-guide.dto';
import { everyWordIn } from '../common/helpers/search-words';
import { sortOrder, type SortColumns } from '../common/helpers/sort';

/** Columnas ordenables de Usuarios. */
const USER_SORT: SortColumns<Prisma.UserOrderByWithRelationInput> = {
  name: (dir) => [{ fullName: dir }],
  email: (dir) => [{ email: dir }],
  role: (dir) => [{ role: { name: dir } }, { fullName: 'asc' }],
  status: (dir) => [{ status: dir }, { fullName: 'asc' }],
};

const SETUP_GUIDE_MAX_KEYS = 20;

/** Lee el JSON guardado descartando claves o valores que no correspondan. */
function toSetupGuideMap(raw: unknown): SetupGuideMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const map: SetupGuideMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (SETUP_GUIDE_STATES.includes(v as SetupGuideState)) map[k] = v as SetupGuideState;
  }
  return map;
}

@Injectable()
export class UsersService {
  constructor(
    private prisma: PrismaService,
    private encryptionService: EncryptionService, // 🔥 INYECTADO
    private eventEmitter: EventEmitter2,
    private institutionConfig: InstitutionConfigService,
  ) {}

  // ==========================================
  // HELPER: VALIDACIÓN DE JERARQUÍA ABAC
  // ==========================================
  private validateHierarchy(
    requestingUser: AuthenticatedUser,
    targetUser: any,
  ) {
    const reqRole = requestingUser.role; // Viene del JWT/Guard
    const targetRoleName = targetUser.role?.name || targetUser.role;

    // 1. Un Super Admin puede gestionar a todos
    if (reqRole === 'SUPER_ADMIN') return;

    // 2. Si es Director:
    if (reqRole === 'DIRECTOR') {
      // PROHIBIDO: Tocar a un Super Admin u otro Director
      if (['SUPER_ADMIN', 'DIRECTOR'].includes(targetRoleName)) {
        throw new ForbiddenException(
          'Jerarquía insuficiente: Un Director no puede gestionar cuentas de nivel administrativo o iguales.',
        );
      }
      return;
    }

    throw new ForbiddenException(
      'No tienes permisos para realizar acciones administrativas.',
    );
  }

  private async findUserOrFailAndValidate(
    id: string,
    requestingUser: AuthenticatedUser,
  ) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!targetUser) throw new NotFoundException('Usuario no encontrado');
    this.validateHierarchy(requestingUser, targetUser);
    return targetUser;
  }

  // ==========================================
  // 1. LÓGICA DE PERFIL PERSONAL
  // ==========================================

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        status: true,
        ci: true,
        phone: true,
        address: true,
        specialty: true,
        role: { select: { name: true } },
        student: { select: { gender: true } },
        guardian: { select: { students: { select: { relationship: true }, take: 1 } } },
      },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    const { student, guardian, ...rest } = user;
    // Género para el avatar de la app: del estudiante, o del parentesco del tutor.
    const relationship = guardian?.students[0]?.relationship?.toUpperCase();
    const gender =
      student?.gender ??
      (relationship === 'MADRE' ? 'FEMENINO' : relationship === 'PADRE' ? 'MASCULINO' : null);

    // Egresados y tutores sin hijos inscritos: la app pasa a solo lectura.
    const standing = await getAccountStanding(this.prisma, user.id, user.role?.name ?? '');

    // 🔥 Desencriptamos los datos antes de enviarlos al front
    return {
      ...rest,
      ...standing,
      gender,
      role: user.role?.name,
      ci: this.encryptionService.decrypt(user.ci),
      phone: this.encryptionService.decrypt(user.phone),
      address: this.encryptionService.decrypt(user.address),
    };
  }

  /** Estado de la guía de preparación del panel de esta cuenta, por gestión. */
  async getSetupGuide(userId: string): Promise<SetupGuideMap> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { setupGuide: true },
    });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return toSetupGuideMap(user.setupGuide);
  }

  /** Marca la guía de una gestión como terminada u omitida; null la vuelve a ofrecer. */
  async setSetupGuide(userId: string, { key, state }: SetSetupGuideDto): Promise<SetupGuideMap> {
    const map = await this.getSetupGuide(userId);
    if (state) map[key] = state;
    else delete map[key];
    // Una entrada por gestión: con un tope se evita que crezca sin límite. La guía
    // de bienvenida no es de una gestión y nunca se descarta.
    const { [SETUP_GUIDE_WELCOME_KEY]: welcome, ...years } = map;
    const next = Object.fromEntries(
      Object.entries(years).slice(-(SETUP_GUIDE_MAX_KEYS - 1)),
    ) as SetupGuideMap;
    if (welcome) next[SETUP_GUIDE_WELCOME_KEY] = welcome;
    await this.prisma.user.update({ where: { id: userId }, data: { setupGuide: next } });
    return next;
  }

  async updateProfile(userId: string, data: UpdateProfileDto) {
    // Solo los campos de autoservicio: nombre y C.I. los corrige Secretaría.
    const updateData: Record<string, string | null | undefined> = {
      phone: data.phone,
      address: data.address,
      specialty: data.specialty,
    };

    // 🔥 Encriptamos los datos sensibles entrantes
    if (data.phone) {
      updateData.phone = this.encryptionService.encrypt(data.phone);
    }
    if (data.address) {
      updateData.address = this.encryptionService.encrypt(data.address);
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
      select: {
        id: true,
        fullName: true,
        email: true,
        ci: true,
        phone: true,
        address: true,
        specialty: true,
        role: { select: { name: true } },
      },
    });

    // 🔥 Desencriptamos la respuesta
    const result = {
      message: 'Perfil actualizado',
      user: {
        ...updatedUser,
        role: updatedUser.role?.name,
        ci: this.encryptionService.decrypt(updatedUser.ci),
        phone: this.encryptionService.decrypt(updatedUser.phone),
        address: this.encryptionService.decrypt(updatedUser.address),
      },
    };

    this.eventEmitter.emit('user.profile_updated', {
      action: 'UPDATE_PROFILE',
      userId,
      targetUserId: userId,
      description: 'Actualización de datos personales del perfil',
    });

    return result;
  }

  /**
   * Cambio voluntario desde el perfil. Una clave actual incorrecta es un dato inválido (400),
   * no una sesión caída: un 401 dispararía la renovación de sesión de los clientes.
   * Al cambiarla se cierran las demás sesiones (por si la clave anterior se filtró);
   * la sesión desde la que se hace el cambio sigue abierta.
   */
  /** ¿El correo está libre? Si no, propone el siguiente: «c.mamani2@…». */
  async checkEmail(email: string) {
    const [local, domain] = email.toLowerCase().trim().split('@');
    const rows = await this.prisma.user.findMany({
      where: {
        email: { startsWith: local, endsWith: `@${domain}`, mode: 'insensitive' },
      },
      select: { email: true },
    });
    const taken = new Set(rows.map((r) => r.email.toLowerCase()));
    if (!taken.has(`${local}@${domain}`)) return { available: true, suggestion: null };
    let n = 2;
    while (taken.has(`${local}${n}@${domain}`)) n++;
    return { available: false, suggestion: `${local}${n}@${domain}` };
  }

  async changePassword(
    userId: string,
    data: ChangePasswordDto,
    currentSessionId?: string,
  ) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    const isPasswordValid = await bcrypt.compare(
      data.currentPassword,
      user.password,
    );
    if (!isPasswordValid)
      throw new BadRequestException('La contraseña actual es incorrecta');
    if (data.newPassword === data.currentPassword)
      throw new BadRequestException('La nueva contraseña debe ser distinta de la actual.');

    const salt = await bcrypt.genSalt(10);
    const hashedNewPassword = await bcrypt.hash(data.newPassword, salt);

    const [, closed] = await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { password: hashedNewPassword },
      }),
      this.prisma.userSession.deleteMany({
        where: {
          userId,
          ...(currentSessionId ? { id: { not: currentSessionId } } : {}),
        },
      }),
    ]);

    this.eventEmitter.emit('user.password_changed', {
      action: 'CHANGE_PASSWORD',
      userId,
      targetUserId: userId,
      description: 'Cambio voluntario de contraseña',
    });

    return {
      message: 'Contraseña actualizada correctamente',
      closedSessions: closed.count,
    };
  }

  // ==========================================
  // 2. LÓGICA ADMINISTRATIVA (ABAC PROTECTED)
  // ==========================================

  /**
   * Roles que quien consulta puede asignar al crear o editar cuentas de personal.
   * Excluye plantillas sin activar, Super Admin, Estudiante (se crean por matrícula)
   * y, para la Dirección, el rol Director.
   */
  async getAssignableRoles(requestingUser: AuthenticatedUser) {
    const excluded = ['SUPER_ADMIN', 'ESTUDIANTE'];
    if (requestingUser.role !== 'SUPER_ADMIN') excluded.push('DIRECTOR');

    const roles = await this.prisma.role.findMany({
      where: { isTemplate: false, name: { notIn: excluded } },
      select: { name: true, description: true },
      orderBy: { name: 'asc' },
    });

    return roles.map((r) => ({ value: r.name, label: r.description ?? r.name }));
  }

  async create(data: any, requestingUser: AuthenticatedUser) {
    // 🔥 ABAC: El Director no puede crear roles superiores
    if (
      requestingUser.role === 'DIRECTOR' &&
      ['SUPER_ADMIN', 'DIRECTOR'].includes(data.role)
    ) {
      throw new ForbiddenException(
        'No puedes crear usuarios con rangos administrativos.',
      );
    }

    // El ingreso busca el correo en minúsculas: guardarlo de otra forma deja la cuenta sin acceso.
    const email = String(data.email).trim().toLowerCase();

    return this.prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { email },
      });
      if (existingUser)
        throw new ConflictException('El correo ya está registrado');

      const roleRecord = await tx.role.findUnique({
        where: { name: data.role },
      });
      if (!roleRecord)
        throw new BadRequestException(`El rol '${data.role}' no existe.`);
      if (roleRecord.isTemplate)
        throw new BadRequestException(
          `El rol '${data.role}' es una plantilla sin activar. Pide al Super Admin que la active.`,
        );

      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(data.passwordRaw, salt);

      const newUser = await tx.user.create({
        data: {
          fullName: data.fullName,
          email,
          password: hashedPassword,
          roleId: roleRecord.id,
          requiresPasswordChange: true,
        },
        include: { role: true },
      });

      const { password: _password, ...result } = newUser;
      const createdUser = { ...result, role: result.role?.name };

      this.eventEmitter.emit('user.created', {
        action: 'CREATE_USER',
        performedById: requestingUser.userId,
        targetUserId: createdUser.id,
        email,
        role: data.role,
        description: `Creación de usuario ${data.fullName} con rol ${data.role}`,
      });

      return createdUser;
    });
  }

  async findAll(
    query: PaginationDto & { role?: string; status?: UserStatus },
    requestingUser: AuthenticatedUser,
  ) {
    const { page = 1, limit = 10, search, role, status } = query;
    const skip = (page - 1) * limit;

    // 🔥 FILTRO ABAC: El Director no puede "ver" que existen Super Admins
    const whereCondition: any = {
      AND: [
        requestingUser.role === 'DIRECTOR'
          ? { role: { name: { not: 'SUPER_ADMIN' } } }
          : {},
        everyWordIn(search, (w) => [
          { fullName: { contains: w, mode: 'insensitive' } },
          { email: { contains: w, mode: 'insensitive' } },
        ]) ?? {},
        role ? { role: { name: role } } : {},
        status ? { status } : {},
      ],
    };

    const [total, data] = await Promise.all([
      this.prisma.user.count({ where: whereCondition }),
      this.prisma.user.findMany({
        where: whereCondition,
        skip,
        take: limit,
        orderBy: sortOrder(query.sort, USER_SORT, [{ createdAt: 'desc' }]),
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
          lastLoginAt: true,
          role: { select: { name: true } },
        },
      }),
    ]);

    return {
      data: data.map((u) => ({ ...u, role: u.role?.name })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async update(
    id: string,
    data: UpdateUserDto & { role?: string },
    requestingUser: AuthenticatedUser,
  ) {
    const targetUser = await this.prisma.user.findUnique({
      where: { id },
      include: { role: true },
    });
    if (!targetUser) throw new NotFoundException(`Usuario no encontrado`);

    // 🔥 VALIDACIÓN ABAC
    this.validateHierarchy(requestingUser, targetUser);

    let roleId: string | undefined = undefined;
    if (data.role) {
      if (
        requestingUser.role === 'DIRECTOR' &&
        ['SUPER_ADMIN', 'DIRECTOR'].includes(data.role)
      ) {
        throw new ForbiddenException(
          'No puedes asignar roles administrativos.',
        );
      }
      const roleRecord = await this.prisma.role.findUnique({
        where: { name: data.role },
      });
      if (!roleRecord) {
        throw new BadRequestException(`El rol '${data.role}' no existe.`);
      }
      if (roleRecord.isTemplate) {
        throw new BadRequestException(
          `El rol '${data.role}' es una plantilla sin activar. Pide al Super Admin que la active.`,
        );
      }
      roleId = roleRecord.id;
    }

    const updatedUser = await this.prisma.user.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined && { fullName: data.fullName }),
        ...(roleId !== undefined && { roleId }),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        status: true,
        role: { select: { name: true } },
      },
    });

    this.eventEmitter.emit('user.updated', {
      action: 'UPDATE_USER',
      performedById: requestingUser.userId,
      targetUserId: id,
      changes: { fullName: data.fullName, role: data.role },
      description: `Actualización de usuario ${updatedUser.fullName}`,
    });

    return {
      message: 'Usuario actualizado',
      user: { ...updatedUser, role: updatedUser.role?.name },
    };
  }

  /**
   * Lo que una persona tiene a cargo en las gestiones abiertas: antes de darla de
   * baja se traspasa, o sus cursos quedan sin quien tome lista ni cargue notas.
   */
  async getResponsibilities(id: string, requestingUser: AuthenticatedUser) {
    await this.findUserOrFailAndValidate(id, requestingUser);
    const openYear = { academicYear: { status: { not: 'CLOSED' as const } } };
    const label = (c: { grade: string; section: string; level: string }) =>
      `${c.grade} "${c.section}" ${c.level}`;

    const [assignments, advisorOf, substitutions, institution] = await Promise.all([
      this.prisma.teacherAssignment.findMany({
        where: { teacherId: id, classroom: openYear },
        select: {
          id: true,
          subject: { select: { name: true } },
          classroom: { select: { grade: true, section: true, level: true } },
        },
      }),
      this.prisma.classroom.findMany({
        where: { advisorId: id, ...openYear },
        select: { id: true, grade: true, section: true, level: true },
      }),
      this.prisma.teacherSubstitution.count({
        where: { substituteTeacherId: id, status: 'ACTIVE' },
      }),
      this.prisma.institution.findFirst({ select: { directorId: true } }),
    ]);

    return {
      assignments: assignments.map((a) => ({
        id: a.id,
        subject: a.subject.name,
        classroom: label(a.classroom),
      })),
      advisorOf: advisorOf.map((c) => ({ id: c.id, classroom: label(c) })),
      activeSubstitutions: substitutions,
      isDirectorTitular: institution?.directorId === id,
    };
  }

  /**
   * Pasa a otro docente todo lo que alguien tiene a cargo en las gestiones abiertas:
   * sus materias (con su horario), sus asesorías y las suplencias que cubre. Lo ya
   * registrado (notas, asistencia, auditoría) sigue a nombre de quien lo hizo.
   */
  async handover(id: string, toUserId: string, requestingUser: AuthenticatedUser) {
    await this.findUserOrFailAndValidate(id, requestingUser);
    if (id === toUserId) throw new BadRequestException('Elige a otra persona para el traspaso.');

    const target = await this.prisma.user.findUnique({
      where: { id: toUserId },
      select: { status: true, role: { select: { name: true } } },
    });
    if (!target || target.status !== 'ACTIVE' || target.role?.name !== 'DOCENTE') {
      throw new BadRequestException('El traspaso solo puede ir a un docente con la cuenta activa.');
    }

    const openYear = { academicYear: { status: { not: 'CLOSED' as const } } };
    const result = await this.prisma.$transaction(async (tx) => {
      const assignmentIds = (
        await tx.teacherAssignment.findMany({
          where: { teacherId: id, classroom: openYear },
          select: { id: true },
        })
      ).map((a) => a.id);

      await tx.teacherAssignment.updateMany({
        where: { id: { in: assignmentIds } },
        data: { teacherId: toUserId },
      });
      // El horario de cada materia va con ella.
      await tx.scheduleSlot.updateMany({
        where: { teacherAssignmentId: { in: assignmentIds } },
        data: { teacherId: toUserId },
      });
      const advisor = await tx.classroom.updateMany({
        where: { advisorId: id, ...openYear },
        data: { advisorId: toUserId },
      });
      const substitutions = await tx.teacherSubstitution.updateMany({
        where: { substituteTeacherId: id, status: 'ACTIVE' },
        data: { substituteTeacherId: toUserId },
      });
      return {
        assignments: assignmentIds.length,
        advisorOf: advisor.count,
        substitutions: substitutions.count,
      };
    });

    this.eventEmitter.emit('user.updated', {
      action: 'HANDOVER_USER',
      performedById: requestingUser.userId,
      targetUserId: id,
      changes: { toUserId, ...result },
      description: `Traspaso de materias y asesorías a otro docente`,
    });

    return { message: 'Traspaso realizado', ...result };
  }

  async remove(id: string, requestingUser: AuthenticatedUser) {
    await this.findUserOrFailAndValidate(id, requestingUser);

    const vacatedDirector = await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { status: 'INACTIVE' },
      });
      await tx.userSession.deleteMany({
        where: { userId: id },
      });
      // Director titular dado de baja: el cargo queda vacante (y el panel lo avisa).
      const institution = await tx.institution.findFirst({ select: { id: true, directorId: true } });
      if (institution?.directorId === id) {
        await keepOutgoingDirectorOnClosedYears(tx);
        await tx.institution.update({ where: { id: institution.id }, data: { directorId: null } });
        return true;
      }
      return false;
    });
    if (vacatedDirector) this.institutionConfig.invalidate();

    this.eventEmitter.emit('user.deactivated', {
      action: 'DEACTIVATE_USER',
      performedById: requestingUser.userId,
      targetUserId: id,
      description: 'Desactivación de cuenta de usuario (soft delete) e invalidación de sesiones',
    });

    return { message: 'Usuario desactivado exitosamente' };
  }

  async reactivate(id: string, requestingUser: AuthenticatedUser) {
    await this.findUserOrFailAndValidate(id, requestingUser);

    await this.prisma.user.update({
      where: { id },
      data: { status: 'ACTIVE' },
    });

    this.eventEmitter.emit('user.reactivated', {
      action: 'REACTIVATE_USER',
      performedById: requestingUser.userId,
      targetUserId: id,
      description: 'Reactivación de cuenta de usuario',
    });

    return { message: 'Usuario reactivado exitosamente' };
  }

  async resetPassword(id: string, requestingUser: AuthenticatedUser) {
    const targetUser = await this.findUserOrFailAndValidate(id, requestingUser);

    const newRawPassword = crypto.randomBytes(6).toString('hex');
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newRawPassword, salt);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { password: hashedPassword, requiresPasswordChange: true },
      }),
      this.prisma.userSession.deleteMany({
        where: { userId: id },
      }),
    ]);

    this.eventEmitter.emit('user.password_reset', {
      action: 'RESET_PASSWORD',
      performedById: requestingUser.userId,
      targetUserId: id,
      description: `Restablecimiento de credenciales para ${targetUser.fullName}`,
    });

    return {
      message: 'Credenciales restauradas',
      newPassword: newRawPassword,
      fullName: targetUser.fullName,
    };
  }

  // ==========================================
  // 3. VALIDACIÓN PEDAGÓGICA (DOCENTE / ASESOR)
  // ==========================================
  async validateTeacherAdvisor(userId: string): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        status: true,
        role: {
          select: {
            name: true,
            permissions: {
              select: {
                permission: {
                  select: {
                    action: true,
                    subject: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new BadRequestException('El usuario asignado como asesor no existe.');
    }

    if (user.status !== 'ACTIVE') {
      throw new BadRequestException('El usuario asignado como asesor no está activo.');
    }

    const permissions =
      user.role?.permissions.map(
        (rp) => `${rp.permission.action}:${rp.permission.subject}`,
      ) || [];

    const isTeacher =
      user.role?.name === 'DOCENTE' ||
      permissions.includes(SystemPermissions.CREATE_OWN_ATTENDANCE) ||
      permissions.includes(SystemPermissions.UPDATE_OWN_GRADE) ||
      permissions.includes(SystemPermissions.MANAGE_ALL);

    if (!isTeacher) {
      throw new BadRequestException(
        'El usuario asignado no tiene privilegios pedagógicos para ser tutor/asesor.',
      );
    }
  }
}
