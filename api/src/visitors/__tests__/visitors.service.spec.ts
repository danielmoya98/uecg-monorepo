import { plainToInstance } from "class-transformer";
import { validateSync } from "class-validator";
import { EncryptionService } from "../../common/services/encryption.service";
import type { PrismaService } from "../../prisma/prisma.service";
import { CreateVisitorDto } from "../visitors.dto";
import { VisitorsService } from "../visitors.service";

describe("Visitantes en portería", () => {
  const visitor = {
    findMany: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
    findUnique: jest.fn(),
  };
  const encryption = new EncryptionService();
  const service = new VisitorsService(
    { visitor } as unknown as PrismaService,
    encryption,
  );
  const row = (over: object = {}) => ({
    id: "v1",
    fullName: "Rosa Choque",
    ci: encryption.encrypt("5678901-1A"),
    visiting: "Dirección",
    reason: null,
    enteredAt: new Date("2027-03-10T13:00:00Z"),
    exitedAt: null,
    registeredBy: { fullName: "Pedro Condori" },
    exitBy: null,
    ...over,
  });

  beforeEach(() => {
    jest.resetAllMocks();
    // 23:30 en Bolivia: en UTC ya es el día siguiente.
    jest.useFakeTimers({ now: new Date("2027-03-11T03:30:00Z") });
    visitor.findMany.mockResolvedValue([row()]);
    visitor.create.mockResolvedValue({ id: "v2" });
  });
  afterEach(() => jest.useRealTimers());

  it("lista el día de Bolivia y cuenta quiénes siguen adentro", async () => {
    visitor.findMany.mockResolvedValue([
      row(),
      row({ id: "v2", exitedAt: new Date() }),
    ]);
    const day = await service.list();
    expect(visitor.findMany.mock.calls[0][0].where.enteredAt).toEqual({
      gte: new Date("2027-03-10T04:00:00Z"),
      lt: new Date("2027-03-11T04:00:00Z"),
    });
    expect(day).toMatchObject({ date: "2027-03-10", total: 2, inside: 1 });
    expect(day.items[0]).toMatchObject({
      ci: "5678901-1A",
      registeredBy: "Pedro Condori",
      status: "INSIDE",
    });
  });

  it("una visita vieja sin salida no cuenta como adentro", async () => {
    const day = await service.list("2027-03-09");
    expect(day.inside).toBe(0);
    expect(day.items[0].status).toBe("NO_EXIT");
  });

  it("guarda el C.I. cifrado y no repite a quien ya está adentro", async () => {
    await service.create(
      { fullName: "Juan Mamani", ci: "1234567", visiting: "Secretaría" },
      "u1",
    );
    const { data } = visitor.create.mock.calls[0][0];
    expect(data.ci).not.toContain("1234567");
    expect(encryption.decrypt(data.ci)).toBe("1234567");
    expect(data.registeredById).toBe("u1");
    await expect(
      service.create(
        { fullName: "Rosa Choque", ci: "5678901 1a", visiting: "Regencia" },
        "u1",
      ),
    ).rejects.toThrow("ya figura adentro");
    expect(visitor.create).toHaveBeenCalledTimes(1);
  });

  it("marca la salida una sola vez y solo el mismo día", async () => {
    visitor.updateMany.mockResolvedValue({ count: 1 });
    await expect(service.exit("v1", "u1")).resolves.toEqual({ id: "v1" });
    expect(visitor.updateMany.mock.calls[0][0].where).toEqual({
      id: "v1",
      exitedAt: null,
      enteredAt: { gte: new Date("2027-03-10T04:00:00Z") },
    });
    visitor.updateMany.mockResolvedValue({ count: 0 });
    visitor.findUnique.mockResolvedValue(row({ exitedAt: new Date() }));
    await expect(service.exit("v1", "u1")).rejects.toThrow("ya estaba");
    visitor.findUnique.mockResolvedValue(row());
    await expect(service.exit("v1", "u1")).rejects.toThrow("otro día");
    visitor.findUnique.mockResolvedValue(null);
    await expect(service.exit("v1", "u1")).rejects.toThrow("no existe");
  });

  it("valida los datos y toma lo vacío como no enviado", () => {
    const check = (data: object) => {
      const dto = plainToInstance(CreateVisitorDto, data);
      return { dto, errors: validateSync(dto).map((e) => e.property) };
    };
    const ok = check({
      fullName: " Rosa  Choque ",
      ci: " ",
      visiting: "Dirección",
      reason: "",
    });
    expect(ok.errors).toEqual([]);
    expect(ok.dto).toMatchObject({ fullName: "Rosa Choque", ci: undefined });
    expect(check({ fullName: "R", ci: "¿?", visiting: "" }).errors).toEqual([
      "fullName",
      "ci",
      "visiting",
    ]);
  });
});
