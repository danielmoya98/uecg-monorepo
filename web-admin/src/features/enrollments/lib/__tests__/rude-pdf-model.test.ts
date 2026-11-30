import { describe, it, expect } from "vitest";
import { buildRudeModel, frequentLanguages, splitDate } from "../rude-pdf-model";
import { rudeText, NATIONS, degreesFor } from "@/features/students/lib/rude-catalog";
import { RUDE_SAMPLE } from "./rude-sample";
import type { EnrollmentDetails } from "../../types/enrollments.types";

const withStudent = (patch: Partial<NonNullable<EnrollmentDetails["student"]>>): EnrollmentDetails => ({
  ...RUDE_SAMPLE,
  student: { ...RUDE_SAMPLE.student!, ...patch },
});

describe("rude-pdf-model", () => {
  it("escribe en mayúsculas sin tildes, como pide la ayuda 2.1", () => {
    const m = buildRudeModel(RUDE_SAMPLE);
    expect(m.student.names).toBe("JOSE MARIA");
    expect(m.sieCode).toBe("80730145");
    expect(rudeText("  Villa   Armonía ")).toBe("VILLA ARMONIA");
  });

  it("un nacional llena 2.5; un extranjero solo 2.5.1 y 2.5.2", () => {
    expect(buildRudeModel(RUDE_SAMPLE).student).toMatchObject({ ci: "12345678", foreignDocCode: "", foreignDocType: "" });
    const foreign = buildRudeModel(withStudent({ documentType: "PASAPORTE", ci: "AB12345", expedition: "" }));
    expect(foreign.student).toMatchObject({ ci: "", foreignDocType: "PASAPORTE", foreignDocCode: "AB12345" });
  });

  it("si vive solo(a) no se llenan 5.2 a 5.5", () => {
    const m = buildRudeModel({ ...RUDE_SAMPLE, rudeRecord: { ...RUDE_SAMPLE.rudeRecord, livesWith: "SOLO" } });
    expect([m.padre, m.madre, m.tutor].every((g) => !g.present && g.names === "")).toBe(true);
  });

  it("separa tutores por vínculo e incluye el parentesco del tutor", () => {
    const m = buildRudeModel(RUDE_SAMPLE);
    expect(m.padre.names).toBe("JUAN");
    expect(m.madre.lastNamePaterno).toBe("MAMANI");
    expect(m.tutor.kinship).toBe("ABUELA");
    expect(m.tutorExtra.present).toBe(false);
  });

  it("4.1.2 acepta lista o texto separado por comas", () => {
    expect(frequentLanguages(["Castellano", "quechua"])).toEqual(["CASTELLANO", "QUECHUA", ""]);
    expect(frequentLanguages("aymara, castellano, inglés, francés")).toEqual(["AYMARA", "CASTELLANO", "INGLES"]);
  });

  it("las fechas se leen en UTC", () => {
    expect(splitDate("2014-03-09T00:00:00.000Z")).toEqual({ day: "09", month: "03", year: "2014" });
    expect(splitDate(null)).toEqual({ day: "", month: "", year: "" });
  });

  it("catálogo: «Ninguno» más los 37 pueblos del formulario y grados propios de la visual", () => {
    expect(NATIONS).toHaveLength(38);
    expect(NATIONS.map((n) => n.value)).toContain("QUECHUA");
    expect(degreesFor("VISUAL").map((d) => d.value)).toEqual(["CEGUERA_TOTAL", "BAJA_VISION"]);
  });
});
