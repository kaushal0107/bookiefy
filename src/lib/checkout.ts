import { api, isDemo } from "./api";

interface OrderResponse {
  orderId: string;
  amount: number;
  currency: string;
  provider: "razorpay" | "mock";
  keyId: string | null;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadScript(): Promise<boolean> {
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function payForBorrow(
  borrowRequestId: string,
  who: { name: string; email: string },
): Promise<{ paid: boolean; reason?: string }> {
  if (isDemo) {
    await api.payments.simulate(borrowRequestId);
    return { paid: true };
  }

  const order = (await api.payments.order(borrowRequestId)) as OrderResponse;

  if (order.provider === "mock" || !order.keyId) {
    return {
      paid: false,
      reason:
        "Razorpay keys are not configured, so checkout cannot open. The order was created and the API will accept a signed callback.",
    };
  }

  const ready = await loadScript();
  if (!ready) return { paid: false, reason: "Could not reach Razorpay checkout." };

  return new Promise((resolve) => {
    const checkout = new window.Razorpay!({
      key: order.keyId,
      amount: order.amount,
      currency: order.currency,
      name: "BookieFY",
      description: "Rent and refundable deposit",
      order_id: order.orderId,
      prefill: { name: who.name, email: who.email },
      theme: { color: "#1faa63" },
      modal: { ondismiss: () => resolve({ paid: false, reason: "Checkout was closed." }) },
      handler: async (response: Record<string, string>) => {
        try {
          await api.payments.verify({
            borrowRequestId,
            razorpayOrderId: response.razorpay_order_id,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpaySignature: response.razorpay_signature,
          });
          resolve({ paid: true });
        } catch {
          resolve({ paid: false, reason: "Payment could not be verified." });
        }
      },
    });
    checkout.open();
  });
}
