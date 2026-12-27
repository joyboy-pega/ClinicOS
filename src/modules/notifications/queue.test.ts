import { describe, expect, it } from "vitest";
import { notificationRetryDelayMs } from "./queue";

describe("notification retries", () => {
  it("backs off exponentially and caps the delay", () => {
    expect(notificationRetryDelayMs(1)).toBe(60_000);
    expect(notificationRetryDelayMs(3)).toBe(240_000);
    expect(notificationRetryDelayMs(20)).toBe(6 * 60 * 60 * 1000);
  });
});
