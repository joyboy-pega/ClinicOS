import { describe, expect, it } from "vitest";
import { isValidDocument } from "./object-storage";

describe("medical document validation", () => {
  it("accepts only matching PDF, JPEG, and PNG signatures", () => {
    expect(isValidDocument(Buffer.from("%PDF-1.7"), "application/pdf")).toBe(true);
    expect(isValidDocument(Buffer.from([0xff, 0xd8, 0xff, 0x00]), "image/jpeg")).toBe(true);
    expect(
      isValidDocument(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        "image/png",
      ),
    ).toBe(true);
    expect(isValidDocument(Buffer.from("<svg/>"), "image/svg+xml")).toBe(false);
    expect(isValidDocument(Buffer.from("not a pdf"), "application/pdf")).toBe(false);
  });
});
