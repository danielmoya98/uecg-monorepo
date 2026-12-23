import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { classifyAudit } from "../../audit/audit-classifier";
import { CreateSurveyDto } from "../surveys.dto";
import { SurveysService } from "../surveys.service";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const survey = (votes = [0, 0], extra: object = {}) => ({
  id: "s1",
  academicYearId: "y",
  question: "¿Qué horario prefieres?",
  closesOn: d("2026-06-04"),
  closedAt: null,
  byClassroom: true,
  classrooms: [{ classroomId: "c1" }],
  createdBy: { fullName: "Directora" },
  options: votes.map((v, i) => ({
    id: `o${i}`,
    text: `Opción ${i}`,
    votes: v,
  })),
  replies: [] as { guardianId: string }[],
  ...extra,
});
const child = (classroomId: string, ...guardians: string[]) => ({
  classroomId,
  academicYearId: "y",
  student: { guardians: guardians.map((guardianId) => ({ guardianId })) },
});
const dto = {
  question: "¿Qué horario prefieres?",
  options: ["Mañana", "Tarde"],
  closesOn: "2026-06-04",
  classroomIds: ["c1"],
};

describe("SurveysService", () => {
  let prisma: any;
  let createInBatches: jest.Mock;
  let service: SurveysService;
  const at = (iso: string) =>
    jest.useFakeTimers({
      now: new Date(iso),
      doNotFake: ["nextTick", "setImmediate"],
    });

  beforeEach(() => {
    at("2026-06-01T12:00:00Z");
    prisma = {
      academicYear: { findFirst: jest.fn().mockResolvedValue({ id: "y" }) },
      classroom: { findMany: jest.fn().mockResolvedValue([{ id: "c1" }]) },
      survey: {
        findUnique: jest.fn().mockResolvedValue(survey()),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn().mockResolvedValue(survey()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      surveyReply: { create: jest.fn() },
      surveyOption: { update: jest.fn() },
      enrollment: { findMany: jest.fn().mockResolvedValue([]) },
      guardian: { findFirst: jest.fn().mockResolvedValue({ id: "g1" }) },
      user: { findMany: jest.fn().mockResolvedValue([{ id: "tut" }]) },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    createInBatches = jest.fn().mockResolvedValue(1);
    service = new SurveysService(prisma, { createInBatches } as any);
  });
  afterEach(() => jest.useRealTimers());

  it("publica con sus opciones en orden y avisa a los tutores", async () => {
    await service.create(dto, "dir");
    await new Promise((r) => setImmediate(r));
    const { data } = prisma.survey.create.mock.calls[0][0];
    expect(data.byClassroom).toBe(true);
    expect(data.options.create).toEqual([
      { text: "Mañana", position: 0 },
      { text: "Tarde", position: 1 },
    ]);
    const [notice] = createInBatches.mock.calls[0][0];
    expect(notice.userId).toBe("tut");
    expect(notice.dto.message).toContain("jueves 4 de junio");
  });

  it.each([
    ["2026-05-31", "ya pasó"],
    ["2026-06-31", "no es válida"],
    ["2026-12-01", "90 días"],
  ])("no admite cerrar el %s", async (closesOn, reason) => {
    await expect(service.create({ ...dto, closesOn }, "dir")).rejects.toThrow(
      reason,
    );
  });

  it("no admite un curso de otra gestión", async () => {
    await expect(
      service.create({ ...dto, classroomIds: ["viejo"] }, "dir"),
    ).rejects.toThrow("ya no existe");
  });

  it("cuenta por familia y esconde los votos hasta tener 3 respuestas", async () => {
    prisma.enrollment.findMany.mockResolvedValue([
      child("c1", "g1", "g2"),
      child("c1", "g3"),
      child("c2", "g1"),
    ]);
    const replies = [{ guardianId: "g1" }, { guardianId: "g2" }];
    prisma.survey.findMany.mockResolvedValue([
      survey([1, 1], { replies }),
      survey([2, 1], { replies }),
    ]);
    const [few, enough] = (await service.list()).surveys;
    expect(few).toMatchObject({ families: 2, familiesReplied: 1, answers: 2 });
    expect(few.options.map((o) => o.votes)).toEqual([null, null]);
    expect(enough.options.map((o) => o.votes)).toEqual([2, 1]);
    expect(JSON.stringify([few, enough])).not.toContain("g1");
  });

  it("el tutor ve solo las de los cursos de sus hijos, sin resultados", async () => {
    prisma.enrollment.findMany.mockResolvedValue([child("c1")]);
    prisma.survey.findMany.mockResolvedValue([
      survey([5, 2], { replies: [{ guardianId: "g1" }] }),
      survey([0, 0], { id: "s2", classrooms: [{ classroomId: "c2" }] }),
      survey([0, 0], { id: "s3", byClassroom: false, classrooms: [] }),
    ]);
    const mine = await service.mine("tut");
    expect(mine.map((s) => [s.id, s.answered])).toEqual([
      ["s1", true],
      ["s3", false],
    ]);
    const query = prisma.survey.findMany.mock.calls[0][0];
    expect(query.include.options.select).toEqual({ id: true, text: true });
  });

  it("guarda quién respondió y suma el voto, sin unir una cosa con la otra", async () => {
    await service.reply("s1", "o1", "tut");
    expect(prisma.surveyReply.create).toHaveBeenCalledWith({
      data: { surveyId: "s1", guardianId: "g1" },
    });
    expect(prisma.surveyOption.update).toHaveBeenCalledWith({
      where: { id: "o1" },
      data: { votes: { increment: 1 } },
    });
  });

  it("rechaza repetir, una opción ajena, una cerrada y a quien no corresponde", async () => {
    prisma.$transaction.mockRejectedValue(
      Object.assign(new Error("unique"), { code: "P2002" }),
    );
    await expect(service.reply("s1", "o1", "tut")).rejects.toThrow(
      "Ya respondiste",
    );
    await expect(service.reply("s1", "otra", "tut")).rejects.toThrow(
      "no existe",
    );
    // Se responde durante todo el último día (hora de Bolivia).
    at("2026-06-05T03:59:00Z");
    await expect(service.reply("s1", "o1", "tut")).rejects.toThrow(
      "Ya respondiste",
    );
    at("2026-06-05T04:01:00Z");
    await expect(service.reply("s1", "o1", "tut")).rejects.toThrow("se cerró");
    prisma.guardian.findFirst.mockResolvedValue(null);
    await expect(service.reply("s1", "o1", "tut")).rejects.toThrow(
      "no es para ti",
    );
  });

  it("valida las opciones", async () => {
    const errors = async (options: unknown) =>
      (
        await validate(
          plainToInstance(CreateSurveyDto, {
            ...dto,
            classroomIds: [],
            options,
          }),
        )
      ).length;
    expect(await errors([" Sí ", "No"])).toBe(0);
    expect(await errors(["Sí"])).toBe(1);
    expect(await errors(["Sí", " sí "])).toBe(1);
    expect(await errors(["Sí", "  "])).toBe(1);
    expect(await errors("Sí")).toBe(1);
  });

  it("la auditoría no registra las respuestas", () => {
    expect(classifyAudit("POST", "/api/v1/surveys/s1/reply").skip).toBe(true);
    expect(classifyAudit("POST", "/api/v1/surveys").action).toBe(
      "SURVEY_CREATE",
    );
  });
});
