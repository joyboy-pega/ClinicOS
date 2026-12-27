import { describe, expect, it } from "vitest";
import { fromMinorUnits, outstandingMinorUnits, toMinorUnits } from "./money";

describe("clinic billing money", () => {
  it("keeps rupee amounts exact in paise", () => {
    expect(toMinorUnits(100.25)).toBe(10025);
    expect(fromMinorUnits(10025)).toBe("100.25");
    expect(() => toMinorUnits(1.001)).toThrow();
  });

  it("rejects unsafe or negative minor-unit amounts", () => {
    expect(() => fromMinorUnits(-1)).toThrow();
    expect(() => fromMinorUnits(Number.MAX_SAFE_INTEGER + 1)).toThrow();
  });

  it("restores only completed refunds to the invoice balance", () => {
    expect(outstandingMinorUnits(10_000, 10_000, 2_500)).toBe(2_500);
    expect(outstandingMinorUnits(10_000, 12_000, 0)).toBe(0);
    expect(() => outstandingMinorUnits(-1, 0, 0)).toThrow();
  });
});
