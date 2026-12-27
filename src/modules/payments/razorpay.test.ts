import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { rupeesToPaise, verifyRazorpayWebhook } from "./razorpay";

afterEach(() => {
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
});

describe("Razorpay request validation", () => {
  it("converts exact paise values and rejects imprecise amounts", () => {
    expect(rupeesToPaise("100.25")).toBe(10025);
    expect(() => rupeesToPaise("0.001")).toThrow();
    expect(() => rupeesToPaise("-10")).toThrow();
  });

  it("verifies webhook HMACs with constant-time digest comparison", () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = "test-webhook-secret";
    const body = '{"event":"payment.captured"}';
    const signature = createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(body).digest("hex");
    expect(verifyRazorpayWebhook(body, signature)).toBe(true);
    expect(verifyRazorpayWebhook(body, "0".repeat(64))).toBe(false);
    expect(verifyRazorpayWebhook(body, null)).toBe(false);
  });
});
