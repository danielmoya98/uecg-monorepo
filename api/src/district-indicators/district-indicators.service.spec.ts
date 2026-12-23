import type { PrismaService } from "../prisma/prisma.service";
import { DistrictIndicatorsService } from "./district-indicators.service";

describe("Indicadores para la Distrital", () => {
  const prisma = {
    academicYear: { findFirst: jest.fn() },
    classroom: { findMany: jest.fn() },
    enrollment: { findMany: jest.fn() },
    institution: { findFirst: jest.fn() },
  };
  const service = new DistrictIndicatorsService(
    prisma as unknown as PrismaService,
  );
  const e = (
    status: string,
    promotionStatus = "PENDING",
    gender = "FEMENINO",
    statusReason: string | null = null,
    classroomId = "a",
  ) => ({
    classroomId,
    status,
    statusReason,
    promotionStatus,
    student: { gender },
  });

  beforeEach(() => {
    prisma.academicYear.findFirst.mockResolvedValue({
      id: "y",
      year: 2026,
      status: "CLOSED",
      directorName: "Directora de 2026",
    });
    prisma.classroom.findMany.mockResolvedValue([
      { id: "a", level: "SECUNDARIA", grade: "SEXTO" },
      { id: "b", level: "SECUNDARIA", grade: "SEXTO" },
    ]);
    prisma.institution.findFirst.mockResolvedValue({
      name: "U.E.",
      rueCode: "1",
      district: "Sucre 1",
      director: { fullName: "Director actual" },
    });
  });

  it("separa abandono, retiro y traslado, y suma los paralelos del grado", async () => {
    prisma.enrollment.findMany.mockResolvedValue([
      e("INSCRITO", "EGRESADO"),
      e("OBSERVADO", "RETENIDO"),
      e("INSCRITO", "PROMOVIDO", "FEMENINO", null, "b"),
      e("RETIRADO", "PENDING", "FEMENINO", "ABANDONO O DESERCIÓN ESCOLAR"),
      e("RETIRADO", "PENDING", "FEMENINO", "PROBLEMAS DE SALUD"),
      e("TRASLADO", "PENDING", "FEMENINO", "TRASPASO"),
      e("INSCRITO", "PENDING", "MASCULINO"),
    ]);
    const { grades, director } = await service.get("y");
    expect(grades).toHaveLength(1);
    expect(grades[0]).toMatchObject({ courses: 2 });
    expect(grades[0].female).toEqual({
      enrolled: 6,
      transferred: 1,
      withdrawn: 1,
      dropped: 1,
      current: 3,
      approved: 2,
      failed: 1,
      pending: 0,
    });
    expect(grades[0].male).toMatchObject({
      enrolled: 1,
      current: 1,
      pending: 1,
    });
    expect(director).toBe("Directora de 2026");
  });

  it("lo que está en trámite o rechazado no es matrícula", async () => {
    prisma.enrollment.findMany.mockResolvedValue([
      e("REVISION_SIE"),
      e("RECHAZADO"),
    ]);
    const result = await service.get();
    expect(result.inReview).toBe(1);
    expect(result.grades[0].female.enrolled).toBe(0);
    expect(prisma.academicYear.findFirst.mock.lastCall[0].where).toEqual({
      status: "ACTIVE",
    });
  });

  it("avisa si la gestión no existe", async () => {
    prisma.academicYear.findFirst.mockResolvedValue(null);
    await expect(service.get("x")).rejects.toThrow("No se encontró");
  });
});
