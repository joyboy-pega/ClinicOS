import { describe, expect, it } from "vitest";
import { canAccessBranch, hasPermission } from "./rbac";

describe("role permissions", () => {
  it("keeps clinical access out of the default accountant role", () => {
    expect(hasPermission("ACCOUNTANT", "invoice:read")).toBe(true);
    expect(hasPermission("ACCOUNTANT", "clinical:read")).toBe(false);
  });

  it("limits branch roles to assigned branches but grants owners org scope", () => {
    expect(canAccessBranch("DOCTOR", "branch-a", ["branch-a"])).toBe(true);
    expect(canAccessBranch("DOCTOR", "branch-b", ["branch-a"])).toBe(false);
    expect(canAccessBranch("OWNER", "branch-b", [])).toBe(true);
  });

  it("uses configured permissions only for custom roles", () => {
    expect(hasPermission("CUSTOM", "patient:read", ["patient:read"])).toBe(true);
    expect(hasPermission("CUSTOM", "patient:read")).toBe(false);
  });

  it("separates refund requests from approvals", () => {
    expect(hasPermission("ACCOUNTANT", "payment:refund")).toBe(true);
    expect(hasPermission("ACCOUNTANT", "payment:refund:approve")).toBe(false);
    expect(hasPermission("OWNER", "payment:refund:approve")).toBe(true);
  });
});
