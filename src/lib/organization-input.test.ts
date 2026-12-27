import { describe, expect, it } from "vitest";
import { organizationInput } from "./organization-input";

describe("organization onboarding input", () => {
  it("trims valid organization and branch names", () => {
    expect(
      organizationInput.parse({ name: "  ClinicOS  ", branchName: "  Central  " }),
    ).toEqual({ name: "ClinicOS", branchName: "Central" });
  });

  it("rejects too-short or oversized names", () => {
    expect(organizationInput.safeParse({ name: "A", branchName: "Central" }).success).toBe(false);
    expect(
      organizationInput.safeParse({
        name: "C".repeat(121),
        branchName: "Central",
      }).success,
    ).toBe(false);
  });
});
