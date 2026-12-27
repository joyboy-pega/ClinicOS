import { describe, expect, it } from "vitest";
import { localClinicTimeToIso, zonedDateParts } from "./branch-time";

describe("branch-local time", () => {
  it("converts clinic wall time to an unambiguous UTC instant", () => {
    expect(localClinicTimeToIso("2026-12-27", "09:00", "Asia/Kolkata")).toBe("2026-12-27T03:30:00.000Z");
    expect(zonedDateParts(new Date("2026-12-27T20:00:00.000Z"), "Asia/Kolkata")).toMatchObject({
      year: "2026",
      month: "12",
      day: "28",
    });
  });

  it("rejects nonexistent daylight-saving times and invalid dates", () => {
    expect(() => localClinicTimeToIso("2026-03-08", "02:30", "America/New_York")).toThrow();
    expect(() => localClinicTimeToIso("2026-02-30", "09:00", "Asia/Kolkata")).toThrow();
  });
});
