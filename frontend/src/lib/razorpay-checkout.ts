import type { RazorpayCheckout } from "@/lib/types";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (data: unknown) => void) => void;
    };
  }
}

export type RazorpaySuccessPayload = {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
};

const SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

/** Cleared on failure so the user can retry after fixing network / ad blocker. */
let inflightLoad: Promise<void> | null = null;

function pollRazorpayReady(timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + timeoutMs;
    const tick = () => {
      if (window.Razorpay) {
        resolve();
        return;
      }
      if (Date.now() >= deadline) {
        reject(
          new Error(
            "Razorpay Checkout did not become ready (timeout). Check your network, VPN, or ad blocker.",
          ),
        );
        return;
      }
      setTimeout(tick, 40);
    };
    tick();
  });
}

/**
 * Ensures checkout.js is loaded and `window.Razorpay` exists.
 * Handles duplicate script tags and `load` events that already fired (SPA / fast remount).
 */
export function loadRazorpayScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.Razorpay) return Promise.resolve();
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async () => {
    let el = document.querySelector(
      `script[src="${SCRIPT_SRC}"]`,
    ) as HTMLScriptElement | null;

    if (!el) {
      el = document.createElement("script");
      el.src = SCRIPT_SRC;
      el.async = true;
      document.body.appendChild(el);
      await new Promise<void>((resolve, reject) => {
        el!.addEventListener("load", () => resolve(), { once: true });
        el!.addEventListener(
          "error",
          () =>
            reject(
              new Error(
                "Could not load Razorpay (blocked, offline, or bad connection).",
              ),
            ),
          { once: true },
        );
      });
    }

    await pollRazorpayReady(20_000);
  })();

  inflightLoad = inflightLoad.catch((e) => {
    inflightLoad = null;
    throw e;
  });

  return inflightLoad;
}

type OpenOpts = {
  checkout: RazorpayCheckout;
  orderNumericId: number;
  storeName?: string;
  onSuccess: (payload: RazorpaySuccessPayload) => void | Promise<void>;
  onFailure: (message: string) => void;
  onDismiss: () => void;
  /** Called right after `open()` so the page can stop showing a disabled “loading” state. */
  onModalOpen?: () => void;
};

/**
 * Opens Razorpay Checkout for a server-created order (order_id is Razorpay's id).
 */
export function openRazorpayCheckout(options: OpenOpts): void {
  const {
    checkout,
    orderNumericId,
    storeName = "Order",
    onSuccess,
    onFailure,
    onDismiss,
    onModalOpen,
  } = options;

  if (!window.Razorpay) {
    onFailure("Payment form is not ready. Please refresh and try again.");
    return;
  }

  const rzp = new window.Razorpay({
    key: checkout.key_id,
    amount: checkout.amount,
    currency: checkout.currency,
    order_id: checkout.order_id,
    name: storeName,
    description: `Order #${orderNumericId}`,
    handler(response: RazorpaySuccessPayload) {
      void Promise.resolve(onSuccess(response)).catch((e: unknown) => {
        const msg =
          e instanceof Error
            ? e.message
            : "Could not confirm payment on our server.";
        onFailure(
          `${msg} If money was debited, contact support with order #${orderNumericId}.`,
        );
      });
    },
    modal: {
      ondismiss() {
        onDismiss();
      },
    },
    theme: { color: "#7c3aed" },
  });

  rzp.on("payment.failed", (failure: unknown) => {
    const f = failure as { error?: { description?: string; reason?: string } };
    const msg =
      f?.error?.description ||
      f?.error?.reason ||
      "Payment failed. You can try again or pay at the store.";
    onFailure(msg);
  });

  rzp.open();
  onModalOpen?.();
}
