import { describe, expect, it } from "vitest";
import { qualitativeOf } from "../qualitative-scale";

describe("qualitativeOf", () => {
  it.each([
    [0, "ED"], [50, "ED"], [50.4, "ED"], [50.5, "DA"], [51, "DA"], [68, "DA"],
    [69, "DO"], [84, "DO"], [85, "DP"], [100, "DP"],
  ])("%s → %s", (score, code) => {
    expect(qualitativeOf(score)?.code).toBe(code);
  });

  it("devuelve null sin nota", () => {
    expect(qualitativeOf(null)).toBeNull();
    expect(qualitativeOf(undefined)).toBeNull();
  });
});
