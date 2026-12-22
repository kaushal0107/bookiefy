export const MOCK_SECRET = "mock-key-secret";

export type PaymentConfig =
  | {
      provider: "razorpay";
      keyId: string;
      keySecret: string;
      signingSecret: string;
      webhookSecret: string;
    }
  | {
      provider: "mock";
      keyId: null;
      keySecret: null;
      signingSecret: string;
      webhookSecret: string;
    };

/**
 * Decide which payment provider to use, failing closed.
 *
 * - Production requires RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and
 *   RAZORPAY_WEBHOOK_SECRET; anything missing throws at startup.
 * - The real provider never reuses the key secret as the webhook secret.
 * - The mock provider and its fixed secret are only available outside
 *   production, and only when ALLOW_MOCK_PAYMENTS=true.
 *
 * Blank values count as unset, since .env.example ships them empty.
 */
export function resolvePaymentConfig(env: NodeJS.ProcessEnv = process.env): PaymentConfig {
  const keyId = env.RAZORPAY_KEY_ID || undefined;
  const keySecret = env.RAZORPAY_KEY_SECRET || undefined;
  const webhookSecret = env.RAZORPAY_WEBHOOK_SECRET || undefined;
  const production = env.NODE_ENV === "production";

  if (production) {
    const missing = [
      ["RAZORPAY_KEY_ID", keyId],
      ["RAZORPAY_KEY_SECRET", keySecret],
      ["RAZORPAY_WEBHOOK_SECRET", webhookSecret],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);
    if (missing.length > 0) {
      throw new Error(`Payments are not configured: ${missing.join(", ")} must be set in production.`);
    }
  }

  if (keyId && keySecret) {
    if (!webhookSecret) {
      throw new Error("RAZORPAY_WEBHOOK_SECRET must be set when Razorpay keys are configured.");
    }
    return { provider: "razorpay", keyId, keySecret, signingSecret: keySecret, webhookSecret };
  }

  if (env.ALLOW_MOCK_PAYMENTS !== "true") {
    throw new Error(
      "Razorpay keys are not configured. Set them, or set ALLOW_MOCK_PAYMENTS=true to use the mock provider outside production.",
    );
  }

  return {
    provider: "mock",
    keyId: null,
    keySecret: null,
    signingSecret: MOCK_SECRET,
    webhookSecret: webhookSecret ?? MOCK_SECRET,
  };
}
