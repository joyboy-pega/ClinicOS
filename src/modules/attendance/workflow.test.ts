import { describe, expect, it } from "vitest";
import { workDateForTimezone } from "./workflow";

describe("attendance local work dates", () => {
  it("uses the branch timezone when the UTC date differs", () => {
    const beforeIndiaMidnight = new Date("2026-12-25T19:00:00.000Z");
    expect(workDateForTimezone(beforeIndiaMidnight, "Asia/Kolkata").toISOString()).toBe(
      "2026-12-26T00:00:00.000Z",
    );
  });
});
