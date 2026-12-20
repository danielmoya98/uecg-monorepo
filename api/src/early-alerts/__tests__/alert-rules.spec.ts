import {
  DEFAULT_RULES,
  evaluateStudent,
  GradeRow,
  isAttended,
  levelOf,
} from "../alert-rules";

const grade = (
  subject: string,
  trimester: number,
  finalScore: number,
  extra: Partial<GradeRow> = {},
): GradeRow => ({
  subject,
  trimester,
  scoreSer: 8,
  scoreSaber: 20,
  scoreHacer: 20,
  scoreAuto: 4,
  totalScore: finalScore,
  finalScore,
  status: "PUBLISHED",
  ...extra,
});
const facts = (over = {}) => ({
  grades: [],
  absentDays: [],
  faults: [],
  ...over,
});
const types = (f: object, rules = DEFAULT_RULES) =>
  evaluateStudent(facts(f), rules).map((r) => r.type);

describe("reglas de las alertas tempranas", () => {
  it("cuenta las materias bajo 51 con la última nota de cada una", () => {
    const grades = [
      grade("Física", 1, 40),
      grade("Física", 2, 60),
      grade("Lenguaje", 2, 50),
      grade("Música", 1, 45),
    ];
    const [reason] = evaluateStudent(facts({ grades }), DEFAULT_RULES);
    expect(reason).toMatchObject({
      type: "FAILING",
      count: 2,
      details: ["Música: 45", "Lenguaje: 50"],
    });
    expect(
      types({ grades: [grade("Física", 2, 51), grade("Lenguaje", 2, 50)] }),
    ).toEqual([]);
  });

  it("ignora un borrador incompleto, pero no uno completo", () => {
    const half = { status: "DRAFT", scoreHacer: null };
    expect(
      types({ grades: [grade("A", 1, 20, half), grade("B", 1, 20, half)] }),
    ).toEqual([]);
    expect(
      types({
        grades: [
          grade("A", 1, 20, { status: "DRAFT" }),
          grade("B", 1, 20, { status: "DRAFT" }),
        ],
      }),
    ).toEqual(["FAILING"]);
  });

  it("detecta la baja del promedio solo con las materias de ambos trimestres", () => {
    const before = [grade("A", 1, 80), grade("B", 1, 70), grade("C", 1, 100)];
    expect(
      types({ grades: [...before, grade("A", 2, 70), grade("B", 2, 60)] }),
    ).toEqual(["GRADE_DROP"]);
    expect(
      types({ grades: [...before, grade("A", 2, 71), grade("B", 2, 62)] }),
    ).toEqual([]);
    expect(types({ grades: [...before, grade("A", 2, 55)] })).toEqual([]);
  });

  it("avisa por faltas y por conducta desde el límite, y un 0 apaga la regla", () => {
    const f = {
      absentDays: ["2026-12-01", "2026-12-02", "2026-12-03"],
      faults: [{ title: "Pelea", faultType: "GRAVE" }],
    };
    expect(types(f)).toEqual(["ABSENCES", "SERIOUS_FAULT"]);
    expect(types({ absentDays: f.absentDays.slice(1) })).toEqual([]);
    expect(
      types(f, {
        failingSubjects: 0,
        gradeDrop: 0,
        absences: 0,
        seriousFaults: 0,
      }),
    ).toEqual([]);
  });

  it("es urgente con dos motivos o con una falta muy grave", () => {
    const level = (f: ReturnType<typeof facts>) =>
      levelOf(evaluateStudent(f, DEFAULT_RULES), f.faults);
    const absentDays = ["2026-12-01", "2026-12-02", "2026-12-03"];
    expect(level(facts({ absentDays }))).toBe("WATCH");
    expect(
      level(
        facts({ absentDays, faults: [{ title: "x", faultType: "GRAVE" }] }),
      ),
    ).toBe("URGENT");
    expect(
      level(facts({ faults: [{ title: "x", faultType: "MUY_GRAVE" }] })),
    ).toBe("URGENT");
  });

  it("vuelve a pendiente cuando algo empeora o aparece otro motivo", () => {
    const reasons = evaluateStudent(
      facts({ absentDays: ["2026-12-01", "2026-12-02", "2026-12-03"] }),
      DEFAULT_RULES,
    );
    expect(isAttended(reasons, [])).toBe(false);
    expect(isAttended(reasons, [{ ABSENCES: 3 }])).toBe(true);
    expect(isAttended(reasons, [{ ABSENCES: 2 }, { ABSENCES: 9 }])).toBe(false);
    expect(isAttended(reasons, [{ FAILING: 2 }, { ABSENCES: 4 }])).toBe(true);
    expect(isAttended(reasons, [{ FAILING: 2 }])).toBe(false);
  });
});
