import { describe, expect, it } from "vitest";
import { MOCK_SECRET, resolvePaymentConfig } from "../lib/payment-config.js";

const razorpay = {
  RAZORPAY_KEY_ID: "rzp_test_key",
  RAZORPAY_KEY_SECRET: "key-secret",
  RAZORPAY_WEBHOOK_SECRET: "webhook-secret",
};

describe("payment config in production", () => {
  it("refuses to start with no Razorpay settings, even if mock payments are allowed", () => {
    expect(() =>
      resolvePaymentConfig({ NODE_ENV: "production", ALLOW_MOCK_PAYMENTS: "true" }),
    ).toThrow(/RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET/);
  });

  it.each(Object.keys(razorpay))("refuses to start when %s is blank", (name) => {
    expect(() =>
      resolvePaymentConfig({ NODE_ENV: "production", ...razorpay, [name]: "" }),
    ).toThrow(new RegExp(name));
  });

  it("uses Razorpay with separate signing and webhook secrets", () => {
    const config = resolvePaymentConfig({ NODE_ENV: "production", ...razorpay });
    expect(config).toMatchObject({
      provider: "razorpay",
      keyId: "rzp_test_key",
      signingSecret: "key-secret",
      webhookSecret: "webhook-secret",
    });
  });
});

describe("payment config outside production", () => {
  it("never falls back from the webhook secret to the key secret", () => {
    expect(() =>
      resolvePaymentConfig({
        NODE_ENV: "development",
        ALLOW_MOCK_PAYMENTS: "true",
        ...razorpay,
        RAZORPAY_WEBHOOK_SECRET: "",
      }),
    ).toThrow(/RAZORPAY_WEBHOOK_SECRET/);
  });

  it("requires an explicit opt in for the mock provider", () => {
    expect(() => resolvePaymentConfig({ NODE_ENV: "development" })).toThrow(/ALLOW_MOCK_PAYMENTS/);
  });

  it("uses the mock provider when opted in and no keys are set", () => {
    const config = resolvePaymentConfig({
      NODE_ENV: "test",
      ALLOW_MOCK_PAYMENTS: "true",
      RAZORPAY_KEY_ID: "",
      RAZORPAY_KEY_SECRET: "",
      RAZORPAY_WEBHOOK_SECRET: "",
    });
    expect(config).toEqual({
      provider: "mock",
      keyId: null,
      keySecret: null,
      signingSecret: MOCK_SECRET,
      webhookSecret: MOCK_SECRET,
    });
  });
});
