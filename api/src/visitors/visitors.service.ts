import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { EncryptionService } from "../common/services/encryption.service";
import { DeparturesService } from "../departures/departures.service";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateVisitorDto } from "./visitors.dto";

const WHO = {
  registeredBy: { select: { fullName: true } },
  exitBy: { select: { fullName: true } },
} as const;

/** Quién entra al colegio, a quién visita y cuándo sale. Sin fotos: ni de la persona ni de su carnet. */
@Injectable()
export class VisitorsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
  ) {}

  /** Visitantes de un día, los últimos primero. */
  async list(date?: string) {
    const today = DeparturesService.boliviaToday();
    const day = date || today;
    const { start, end } = DeparturesService.boliviaDayRange(day);
    const rows = await this.prisma.visitor.findMany({
      where: { enteredAt: { gte: start, lt: end } },
      include: WHO,
      orderBy: { enteredAt: "desc" },
    });
    const items = rows.map(({ registeredBy, exitBy, ...v }) => ({
      ...v,
      ci: this.encryption.decrypt(v.ci),
      registeredBy: registeredBy?.fullName ?? null,
      exitBy: exitBy?.fullName ?? null,
      // De un día anterior ya no está adentro: solo faltó marcar la salida.
      status: v.exitedAt ? "LEFT" : day === today ? "INSIDE" : "NO_EXIT",
    }));
    return {
      date: day,
      total: items.length,
      inside: items.filter((v) => v.status === "INSIDE").length,
      items,
    };
  }

  async create(dto: CreateVisitorDto, userId: string) {
    const { items } = await this.list();
    const key = (ci: string) => ci.replace(/[^0-9a-z]/gi, "").toUpperCase();
    const { ci } = dto;
    // Doble toque, o alguien que volvió a entrar sin que se marcara su salida.
    if (
      ci &&
      items.some((v) => v.status === "INSIDE" && v.ci && key(v.ci) === key(ci))
    )
      throw new BadRequestException(
        "Esa persona ya figura adentro. Marca primero su salida.",
      );
    const { id } = await this.prisma.visitor.create({
      data: {
        fullName: dto.fullName,
        ci: this.encryption.encrypt(ci ?? null),
        visiting: dto.visiting,
        reason: dto.reason,
        registeredById: userId,
      },
    });
    return { id };
  }

  /** La hora de salida es la de este momento: por eso solo se marca el mismo día. */
  async exit(id: string, userId: string) {
    const { start } = DeparturesService.boliviaDayRange(
      DeparturesService.boliviaToday(),
    );
    const { count } = await this.prisma.visitor.updateMany({
      where: { id, exitedAt: null, enteredAt: { gte: start } },
      data: { exitedAt: new Date(), exitById: userId },
    });
    if (count) return { id };
    const visitor = await this.prisma.visitor.findUnique({ where: { id } });
    if (!visitor) throw new NotFoundException("Ese visitante no existe.");
    throw new BadRequestException(
      visitor.exitedAt
        ? "Su salida ya estaba registrada."
        : "La visita es de otro día: ya no se puede marcar su salida.",
    );
  }
}
