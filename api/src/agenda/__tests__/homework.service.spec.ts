import { HomeworkService } from "../homework.service";

const NOW = new Date("2027-03-15T20:00:00Z");
const BEFORE = new Date("2027-03-15T19:00:00Z");
const AFTER = new Date("2027-03-15T21:00:00Z");
const student = { userId: "u1", permissions: [] } as any;

describe("Tareas en línea", () => {
  let prisma: any;
  let files: any;
  let service: HomeworkService;
  let item: any;
  const save = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    item = { submitBy: AFTER, acceptsLate: false, submissions: [] };
    prisma = {
      enrollment: {
        findFirst: jest.fn().mockResolvedValue({ id: "e1", classroomId: "c1" }),
      },
      agendaItem: { findFirst: jest.fn(() => Promise.resolve(item)) },
      homeworkSubmission: { upsert: jest.fn(), findUnique: jest.fn() },
      studentGuardian: { findFirst: jest.fn().mockResolvedValue(null) },
      teacherSubstitution: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    files = { remove: jest.fn().mockResolvedValue(undefined) };
    save.mockReset().mockResolvedValue({ id: "nuevo" });
    service = new HomeworkService(prisma, files, {} as any);
  });
  afterEach(() => jest.useRealTimers());

  const submit = (dto = { text: "Listo" } as any, withFile = false) =>
    service.submit("i1", dto, student, withFile ? save : undefined);

  it("entrega a tiempo un texto; vacía no", async () => {
    await expect(submit()).resolves.toMatchObject({ late: false });
    await expect(submit({})).rejects.toThrow("Escribe algo");
    expect(prisma.homeworkSubmission.upsert).toHaveBeenCalledTimes(1);
  });

  it("al cambiar el documento borra el anterior; sin tocarlo, lo conserva", async () => {
    item.submissions = [{ fileId: "viejo", submittedAt: BEFORE }];
    await submit({ text: "Otra" });
    expect(
      prisma.homeworkSubmission.upsert.mock.calls[0][0].update.fileId,
    ).toBe("viejo");
    expect(files.remove).not.toHaveBeenCalled();
    await submit({}, true);
    expect(files.remove).toHaveBeenCalledWith("viejo");
    await expect(submit({ removeDocument: true })).rejects.toThrow(
      "Escribe algo",
    );
  });

  it("fuera de plazo no guarda el archivo, salvo que se acepten tardías", async () => {
    item.submitBy = BEFORE;
    await expect(submit({}, true)).rejects.toThrow("terminó");
    expect(save).not.toHaveBeenCalled();
    item.acceptsLate = true;
    await expect(submit()).resolves.toMatchObject({ late: true });
    // Una entrega a tiempo no se convierte en tardía.
    item.submissions = [{ submittedAt: new Date("2027-03-15T18:00:00Z") }];
    await expect(submit()).rejects.toThrow("ya no se puede cambiar");
  });

  it("si no se pudo registrar, no deja el archivo suelto", async () => {
    prisma.homeworkSubmission.upsert.mockRejectedValue(new Error("base"));
    await expect(submit({}, true)).rejects.toThrow("base");
    expect(files.remove).toHaveBeenCalledWith("nuevo");
  });

  it("abre el documento el estudiante, su tutor y su docente; nadie más", async () => {
    prisma.homeworkSubmission.findUnique.mockResolvedValue({
      fileId: "f1",
      agendaItem: { teacherAssignment: { id: "a", teacherId: "t1" } },
      enrollment: { student: { id: "s1", user: { id: "u1" } } },
    });
    const as = (userId: string) =>
      service.documentId("h1", { userId, permissions: [] } as any);
    await expect(as("u1")).resolves.toBe("f1");
    await expect(as("t1")).resolves.toBe("f1");
    await expect(as("otro")).rejects.toThrow("Privacidad");
    prisma.studentGuardian.findFirst.mockResolvedValue({ studentId: "s1" });
    await expect(as("tutor")).resolves.toBe("f1");
    // Un tutor mira, pero no borra.
    await expect(
      service.removableDocumentId("h1", {
        userId: "tutor",
        permissions: [],
      } as any),
    ).rejects.toThrow("Privacidad");
  });
});
