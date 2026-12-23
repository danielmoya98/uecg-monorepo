import {
  ExecutionContext,
  INestApplication,
  ValidationPipe,
} from "@nestjs/common";
import { EventEmitter2 } from "@nestjs/event-emitter";
import { AuthGuard } from "@nestjs/passport";
import { Test } from "@nestjs/testing";
import { getQueueToken } from "@nestjs/bullmq";
import { AllExceptionsFilter } from "../../common/filters/http-exception.filter";
import { ResponseInterceptor } from "../../common/interceptors/response.interceptor";
import { EncryptionService } from "../../common/services/encryption.service";
import { DisciplineController } from "../../discipline/discipline.controller";
import { DisciplineService } from "../../discipline/discipline.service";
import { FirebaseService } from "../../firebase/firebase.service";
import { GradeExtensionsService } from "../../grades/grade-extensions.service";
import { GradesController } from "../../grades/grades.controller";
import { GradesService } from "../../grades/grades.service";
import { PrismaService } from "../../prisma/prisma.service";
import { SystemNotificationsService } from "../../system-notifications/system-notifications.service";
import { DocumentsService } from "../documents.service";
import { FilesService } from "../files.service";

const ID = "22222222-2222-4222-8222-222222222222";
const CITATION = {
  studentId: "11111111-1111-4111-8111-111111111111",
  reason: "BEHAVIOR",
  title: "Conducta",
  description: "Detalle",
  scheduledDate: "2099-06-01T15:00:00.000Z",
};
const CHANGE = { gradeId: ID, reason: "Error al transcribir" };

/** Por HTTP: adjuntar al citar y al pedir un cambio de nota, y quién abre o elimina el archivo. */
describe("Adjuntos de citaciones y cambios de nota", () => {
  let app: INestApplication;
  let url: string;
  let user: { userId: string; permissions: string[] };
  const files = { save: jest.fn(), read: jest.fn(), remove: jest.fn() };
  const events = { emit: jest.fn() };
  const prisma: any = {
    student: { findUnique: jest.fn() },
    parentCitation: {
      count: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    grade: { findUnique: jest.fn() },
    gradeChangeRequest: { findFirst: jest.fn(), create: jest.fn() },
    user: { findUnique: jest.fn() },
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [DisciplineController, GradesController],
      providers: [
        DisciplineService,
        GradesService,
        DocumentsService,
        { provide: FilesService, useValue: files },
        { provide: PrismaService, useValue: prisma },
        { provide: EventEmitter2, useValue: events },
        { provide: EncryptionService, useValue: {} },
        { provide: FirebaseService, useValue: {} },
        { provide: SystemNotificationsService, useValue: {} },
        { provide: GradeExtensionsService, useValue: {} },
        { provide: getQueueToken("notifications-queue"), useValue: {} },
      ],
    })
      .overrideGuard(AuthGuard("jwt"))
      .useValue({
        canActivate: (c: ExecutionContext) => {
          c.switchToHttp().getRequest().user = user;
          return true;
        },
      })
      .compile();
    jest
      .spyOn(module.get(GradesService) as any, "verifyAssignmentOwnership")
      .mockResolvedValue(undefined);
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new AllExceptionsFilter());
    app.useGlobalInterceptors(new ResponseInterceptor());
    await app.listen(0, "127.0.0.1");
    url = await app.getUrl();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    jest.clearAllMocks();
    files.save.mockResolvedValue({ id: "f1" });
    files.read.mockResolvedValue({
      data: Buffer.from("PDF"),
      contentType: "application/pdf",
    });
    prisma.student.findUnique.mockResolvedValue({
      id: "s1",
      names: "Ana",
      guardians: [],
    });
    prisma.parentCitation.count.mockResolvedValue(0);
    prisma.parentCitation.create.mockResolvedValue({
      id: ID,
      status: "PENDING",
    });
    prisma.parentCitation.findFirst.mockResolvedValue({ documentFileId: "f1" });
    prisma.grade.findUnique.mockResolvedValue({
      teacherAssignment: {},
      enrollment: {},
    });
    prisma.gradeChangeRequest.findFirst.mockResolvedValue(null);
    prisma.gradeChangeRequest.create.mockResolvedValue({ id: ID });
  });

  const as = (userId: string, ...permissions: string[]) =>
    (user = { userId, permissions });
  const post = (
    path: string,
    fields: Record<string, string>,
    content?: string,
  ) => {
    const form = new FormData();
    Object.entries(fields).forEach(([k, v]) => form.append(k, v));
    if (content) form.append("file", new Blob([content]), "a.pdf");
    return fetch(url + path, { method: "POST", body: form });
  };

  it("cita con y sin documento", async () => {
    as("dir", "manage:all:Discipline");
    expect(
      (await post("/discipline/citations", CITATION, "%PDF-1.7")).status,
    ).toBe(201);
    expect(files.save).toHaveBeenCalledWith(
      "CITATION",
      expect.any(Buffer),
      "dir",
    );
    expect(
      prisma.parentCitation.create.mock.calls[0][0].data.documentFileId,
    ).toBe("f1");
    const json = await fetch(`${url}/discipline/citations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(CITATION),
    });
    expect(json.status).toBe(201);
    expect(files.save).toHaveBeenCalledTimes(1);
  });

  it("no guarda el archivo si la citación no es válida", async () => {
    as("dir", "manage:all:Discipline");
    const past = { ...CITATION, scheduledDate: "2020-01-01T15:00:00.000Z" };
    expect((await post("/discipline/citations", past, "%PDF-1.7")).status).toBe(
      400,
    );
    expect(files.save).not.toHaveBeenCalled();
  });

  it("el tutor abre solo lo de sus hijos y la apertura queda registrada", async () => {
    as("tut", "read:own:Guardian");
    const res = await fetch(`${url}/discipline/citations/${ID}/document`);
    expect(await res.text()).toBe("PDF");
    expect(prisma.parentCitation.findFirst.mock.calls[0][0].where).toEqual({
      id: ID,
      student: { guardians: { some: { guardian: { user: { id: "tut" } } } } },
    });
    expect(events.emit).toHaveBeenCalledWith(
      "system.audit.log",
      expect.objectContaining({
        userId: "tut",
        action: "CITATION_DOCUMENT_OPEN",
      }),
    );
    prisma.parentCitation.findFirst.mockResolvedValue(null);
    expect(
      (await fetch(`${url}/discipline/citations/${ID}/document`)).status,
    ).toBe(404);
  });

  it("solo quien gestiona disciplina elimina el documento", async () => {
    const remove = () =>
      fetch(`${url}/discipline/citations/${ID}/document`, { method: "DELETE" });
    as("tut", "read:own:Guardian");
    expect((await remove()).status).toBe(403);
    expect(files.remove).not.toHaveBeenCalled();
    as("dir", "manage:all:Discipline");
    expect((await remove()).status).toBe(200);
    expect(files.remove).toHaveBeenCalledWith("f1");
  });

  it("el docente pide el cambio con respaldo: las notas llegan como números", async () => {
    as("doc", "update:own:Grade");
    const res = await post(
      "/grades/change-requests",
      { ...CHANGE, proposedSaber: "38" },
      "%PDF-1.7",
    );
    expect(res.status).toBe(201);
    expect(
      prisma.gradeChangeRequest.create.mock.calls[0][0].data,
    ).toMatchObject({
      proposedSaber: 38,
      documentFileId: "f1",
    });
    const bad = await post(
      "/grades/change-requests",
      { ...CHANGE, proposedSaber: "" },
      "%PDF-1.7",
    );
    expect(bad.status).toBe(400);
  });

  it("el respaldo lo ven su autor y Dirección; la familia no", async () => {
    const open = () => fetch(`${url}/grades/change-requests/${ID}/document`);
    const where = () =>
      prisma.gradeChangeRequest.findFirst.mock.lastCall[0].where;
    prisma.gradeChangeRequest.findFirst.mockResolvedValue({
      documentFileId: "f1",
    });
    as("tut", "read:own:Guardian");
    expect((await open()).status).toBe(403);
    as("doc", "update:own:Grade");
    expect((await open()).status).toBe(200);
    expect(where()).toEqual({ id: ID, requestedById: "doc" });
    as("dir", "read:all:Grade");
    expect((await open()).status).toBe(200);
    expect(where()).toEqual({ id: ID });
  });
});
