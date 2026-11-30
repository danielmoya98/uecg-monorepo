// @vitest-environment node
import { describe, it, expect } from "vitest";
import { renderToBuffer } from "@react-pdf/renderer";
import RudePdfTemplate from "../../components/RudePdfTemplate";
import { RUDE_SAMPLE } from "./rude-sample";

describe("RudePdfTemplate", () => {
  it("genera las tres páginas del formulario oficial sin errores", async () => {
    const buffer = await renderToBuffer(<RudePdfTemplate data={RUDE_SAMPLE} />);
    const pdf = buffer.toString("latin1");
    expect(pdf.startsWith("%PDF")).toBe(true);
    // Anverso, reverso y ayuda: nada se desborda a una cuarta página.
    expect(pdf.match(/\/Type \/Page\b/g)?.length).toBe(3);
  }, 30000);
});
