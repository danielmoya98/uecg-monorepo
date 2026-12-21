import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { CreateSchoolEventDto } from "./school-event.dto";

/** Eventos que el colegio anota en el calendario de una gestión. */
@Injectable()
export class SchoolEventsService {
  constructor(private readonly prisma: PrismaService) {}

  list(academicYearId: string) {
    return this.prisma.schoolEvent.findMany({
      where: { academicYearId },
      orderBy: [{ date: "asc" }, { time: "asc" }],
    });
  }

  async create(dto: CreateSchoolEventDto) {
    const year = await this.prisma.academicYear.findUnique({
      where: { id: dto.academicYearId },
      select: { year: true },
    });
    if (!year) throw new NotFoundException("La gestión indicada no existe.");
    const date = new Date(`${dto.date}T00:00:00.000Z`);
    // Un 31 de abril pasa el formato, pero no existe.
    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== dto.date
    )
      throw new BadRequestException("La fecha no es válida.");
    if (date.getUTCFullYear() !== year.year)
      throw new BadRequestException(
        `La fecha debe estar dentro de la gestión ${year.year}.`,
      );
    return this.prisma.schoolEvent.create({
      data: {
        academicYearId: dto.academicYearId,
        name: dto.name,
        date,
        time: dto.time ?? null,
        audience: dto.audience,
      },
    });
  }

  async remove(id: string) {
    const { count } = await this.prisma.schoolEvent.deleteMany({
      where: { id },
    });
    if (count === 0) throw new NotFoundException("El evento ya no existe.");
    return { id };
  }
}
