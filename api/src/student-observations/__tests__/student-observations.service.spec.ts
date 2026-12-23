import { SystemPermissions as P } from "../../auth/constants/permissions.constant";
import type { AuthenticatedUser } from "../../auth/interfaces/authenticated-user.interface";
import { diffRows } from "../../prisma/audit-capture";
import { StudentObservationsService } from "../student-observations.service";

const HOUR = 3_600_000;
const user = (userId: string, ...permissions: P[]) =>
  ({ userId, permissions }) as unknown as AuthenticatedUser;
const teacher = user("t1", P.UPDATE_OWN_GRADE);
const row = (id: string, authorId: string, hoursAgo: number) => ({
  id,
  authorId,
  kind: "ACADEMIC",
  text: "No entregó la tarea",
  createdAt: new Date(Date.now() - hoursAgo * HOUR),
  editedAt: null,
  author: { fullName: authorId },
  subject: null,
  enrollment: { academicYear: { year: 2026 } },
});

describe("StudentObservationsService", () => {
  let prisma: any;
  let service: StudentObservationsService;
  const classroom = (advisorId: string | null, subjects: string[]) =>
    prisma.enrollment.findFirst.mockResolvedValue({
      classroom: {
        advisorId,
        subjectAssignments: subjects.map((id) => ({
          subject: { id, name: id },
        })),
      },
    });

  beforeEach(() => {
    prisma = {
      enrollment: {
        findUnique: jest.fn().mockResolvedValue({ studentId: "s1" }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      studentObservation: {
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue({ id: "o1" }),
        count: jest.fn().mockResolvedValue(0),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    service = new StudentObservationsService(prisma);
  });

  it("el docente solo ve las suyas y las corrige durante 24 horas", async () => {
    classroom("otro", ["mat"]);
    prisma.studentObservation.findMany.mockResolvedValue([
      row("a", "t1", 23),
      row("b", "t1", 25),
    ]);
    const res = await service.list(teacher, "e1");
    expect(prisma.studentObservation.findMany.mock.calls[0][0].where).toEqual({
      enrollment: { studentId: "s1" },
      authorId: "t1",
    });
    expect(res).toMatchObject({ scope: "OWN", canWrite: true });
    expect(res.items.map((i) => i.canEdit)).toEqual([true, false]);
  });

  it("el asesor y Dirección ven todas, pero no corrigen las ajenas", async () => {
    prisma.studentObservation.findMany.mockResolvedValue([row("a", "t2", 1)]);
    classroom("t1", []);
    const advisor = await service.list(teacher, "e1");
    expect(advisor).toMatchObject({ scope: "ALL", canWrite: true });

    classroom("otro", []);
    const direccion = await service.list(
      user("d1", P.MANAGE_ALL_TEACHER_ASSIGNMENT),
      "e1",
    );
    expect(direccion).toMatchObject({ scope: "ALL", canWrite: false });
    for (const [{ where }] of prisma.studentObservation.findMany.mock.calls)
      expect(where).toEqual({ enrollment: { studentId: "s1" } });
    expect([...advisor.items, ...direccion.items].some((i) => i.canEdit)).toBe(
      false,
    );
  });

  it("quien no le enseña no ve ni escribe", async () => {
    classroom("otro", []);
    const dto = { kind: "ACADEMIC" as const, text: "Hola mundo" };
    expect(await service.list(teacher, "e1")).toMatchObject({
      scope: "OWN",
      canWrite: false,
      items: [],
    });
    await expect(service.create(teacher, "e1", dto)).rejects.toThrow(
      "tus materias",
    );
    // Gestión pasada o retirado: tampoco se escribe.
    prisma.enrollment.findFirst.mockResolvedValue(null);
    await expect(service.create(teacher, "e1", dto)).rejects.toThrow(
      "tus materias",
    );
    expect(prisma.studentObservation.create).not.toHaveBeenCalled();
  });

  it("exige una materia propia, salvo al asesor", async () => {
    const dto = { kind: "SUPPORT" as const, text: "Se le dio apoyo" };
    classroom("otro", ["mat"]);
    await expect(service.create(teacher, "e1", dto)).rejects.toThrow("materia");
    await expect(
      service.create(teacher, "e1", { ...dto, subjectId: "fis" }),
    ).rejects.toThrow("No dictas");
    await service.create(teacher, "e1", { ...dto, subjectId: "mat" });
    classroom("t1", []);
    await service.create(teacher, "e1", dto);
    expect(prisma.studentObservation.create).toHaveBeenCalledTimes(2);
  });

  it("pasadas las 24 horas, o si es ajena, no se cambia ni se borra", async () => {
    const none = { count: 0 };
    prisma.studentObservation.updateMany.mockResolvedValue(none);
    prisma.studentObservation.deleteMany.mockResolvedValue(none);
    await expect(service.remove(teacher, "o1")).rejects.toThrow("no es tuya");
    prisma.studentObservation.count.mockResolvedValue(1);
    await expect(
      service.update(teacher, "o1", { kind: "FAMILY", text: "Otra cosa" }),
    ).rejects.toThrow("24 horas");
    const { where } = prisma.studentObservation.deleteMany.mock.calls[0][0];
    expect(where).toMatchObject({ id: "o1", authorId: "t1" });
    expect(Date.now() - where.createdAt.gte.getTime()).toBeCloseTo(
      24 * HOUR,
      -3,
    );
  });

  it("en Auditoría consta el cambio, nunca el texto", () => {
    const was = { id: "o1", kind: "FAMILY", text: "Privado" };
    expect(
      diffRows("studentObservation", was, { ...was, text: "Otro" }),
    ).toEqual([{ field: "text", masked: true }]);
    expect(diffRows("studentObservation", null, was)).toEqual([]);
    expect(diffRows("studentObservation", was, null)).toEqual([]);
  });
});
