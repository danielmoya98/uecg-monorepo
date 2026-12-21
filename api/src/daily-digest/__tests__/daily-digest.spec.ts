import { DailyDigestService } from "../daily-digest.service";
import { digestMessage, type DigestFacts } from "../digest-message";

const students = {
  students: 231,
  withRecords: 225,
  absentDay: 12,
  late: 5,
  escapes: 1,
  justified: 3,
};
const facts = (over: Partial<DigestFacts> = {}): DigestFacts => ({
  students,
  teachersMissing: 0,
  classesMissing: 0,
  classesExpected: 35,
  citationsToday: 0,
  citationsNext: 0,
  nextDay: "mañana",
  ...over,
});

describe("Texto del resumen diario", () => {
  it("resume con cantidades y singular correcto", () => {
    expect(
      digestMessage(
        facts({
          teachersMissing: 1,
          classesMissing: 2,
          citationsToday: 2,
          citationsNext: 1,
        }),
      ),
    ).toBe(
      "Asistencia: 210 de 231 (12 faltas, 5 atrasos, 1 fuga, 3 licencias, 6 sin registro). 1 docente no pasó lista en 2 clases. Citaciones: 2 hoy y 1 mañana.",
    );
  });

  it("no inventa asistencia cuando nadie la registró, ni habla de lo que no hubo", () => {
    const none = {
      ...students,
      withRecords: 0,
      absentDay: 0,
      late: 0,
      escapes: 0,
      justified: 0,
    };
    expect(digestMessage(facts({ students: none, classesExpected: 0 }))).toBe(
      "Asistencia: hoy no se registró a ningún estudiante.",
    );
    expect(digestMessage(facts())).toContain(
      "Todos los docentes pasaron lista.",
    );
  });
});

describe("Envío del resumen diario", () => {
  let row: {
    id: string;
    enabled: boolean;
    time: string;
    lastSentOn: Date | null;
  };
  let prisma: any;
  let compliance: any;
  let notifyPermission: jest.Mock;
  let service: DailyDigestService;
  const at = (iso: string) => jest.setSystemTime(new Date(iso));

  beforeEach(() => {
    jest.useFakeTimers();
    at("2026-06-12T18:30:00Z"); // viernes 14:30 en La Paz
    row = { id: "default", enabled: true, time: "14:30", lastSentOn: null };
    prisma = {
      dailyDigestSettings: {
        upsert: jest.fn(() => Promise.resolve({ ...row })),
        update: jest.fn(({ data }) =>
          Promise.resolve(Object.assign(row, data)),
        ),
        updateMany: jest.fn(({ data }) => {
          if (row.lastSentOn && row.lastSentOn >= data.lastSentOn)
            return Promise.resolve({ count: 0 });
          row.lastSentOn = data.lastSentOn;
          return Promise.resolve({ count: 1 });
        }),
      },
      parentCitation: {
        count: jest.fn().mockResolvedValueOnce(0).mockResolvedValueOnce(2),
      },
    };
    compliance = {
      list: jest.fn().mockResolvedValue({
        noClassesToday: null,
        teachers: [
          { attendance: { todayMissed: 2, todayExpected: 3 } },
          { attendance: { todayMissed: 0, todayExpected: 2 } },
        ],
      }),
    };
    notifyPermission = jest.fn().mockResolvedValue([]);
    service = new DailyDigestService(
      prisma,
      { getTodaySummary: jest.fn().mockResolvedValue({ students }) } as any,
      compliance,
      { notifyPermission } as any,
    );
  });
  afterEach(() => jest.useRealTimers());

  it("llega una sola vez, solo a quien gestiona docentes, y el viernes adelanta lo del lunes", async () => {
    expect(await service.sendWhenDue()).toBe(true);
    at("2026-06-12T18:35:00Z");
    expect(await service.sendWhenDue()).toBe(false);
    expect(notifyPermission).toHaveBeenCalledTimes(1);
    const [permissions, dto] = notifyPermission.mock.calls[0];
    expect(permissions).toEqual(["manage:all:TeacherAssignment"]);
    expect(dto).toMatchObject({
      type: "WARNING",
      link: "/teacher-compliance",
      title: "Resumen del viernes 12 de junio",
    });
    expect(dto.message).toContain(
      "1 docente no pasó lista en 2 clases. Citaciones: 2 el lunes.",
    );
    // Lunes completo en hora de Bolivia.
    expect(
      prisma.parentCitation.count.mock.calls[1][0].where.scheduledDate,
    ).toEqual({
      gte: new Date("2026-06-15T04:00:00Z"),
      lt: new Date("2026-06-16T04:00:00Z"),
    });
  });

  it("respeta la hora: ni antes ni más de 2 horas tarde", async () => {
    at("2026-06-12T18:25:00Z");
    expect(await service.sendWhenDue()).toBe(false);
    at("2026-06-12T20:35:00Z");
    expect(await service.sendWhenDue()).toBe(false);
    expect(row.lastSentOn).toBeNull();
    at("2026-06-12T20:00:00Z");
    expect(await service.sendWhenDue()).toBe(true);
  });

  it("apagado o sin clases no envía nada", async () => {
    row.enabled = false;
    expect(await service.sendWhenDue()).toBe(false);
    row.enabled = true;
    compliance.list.mockResolvedValue({
      noClassesToday: "Corpus Christi",
      teachers: [],
    });
    expect(await service.sendWhenDue()).toBe(false);
    expect(notifyPermission).not.toHaveBeenCalled();
    expect(await service.get()).toEqual({
      enabled: true,
      time: "14:30",
      preview: null,
      noClasses: "Corpus Christi",
    });
  });

  it("si falla el cálculo, lo intenta de nuevo", async () => {
    jest.spyOn(service["logger"], "error").mockImplementation();
    compliance.list.mockRejectedValueOnce(new Error("base caída"));
    expect(await service.sendWhenDue()).toBe(false);
    expect(await service.sendWhenDue()).toBe(true);
  });
});
