"use client";

import { useAppStore } from "@/providers/app-store";
import { AUTH_EVENT } from "@/lib/auth-events";
import {
  placeOrder,
  readTokens,
  fetchSiteSettings,
  verifyRazorpayPayment,
} from "@/lib/client-api";
import {
  loadRazorpayScript,
  openRazorpayCheckout,
} from "@/lib/razorpay-checkout";
import type { PaymentMethod, RazorpayCheckout } from "@/lib/types";
import Link from "next/link";
import { SITE_SETTINGS_FALLBACK } from "@/lib/site-settings-fallback";
import { useCallback, useEffect, useMemo, useState } from "react";

function formatInr(paise: number) {
  return (paise / 100).toFixed(2);
}

export default function CartPage() {
  const {
    cart,
    setQuantity,
    removeLine,
    clearCart,
    cartSubtotalPaise,
    orderMode,
  } = useAppStore();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneId, setDoneId] = useState<number | null>(null);
  const [siteBrand, setSiteBrand] = useState(SITE_SETTINGS_FALLBACK.site_name);
  const [loggedIn, setLoggedIn] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("pay_at_store");

  useEffect(() => {
    void fetchSiteSettings().then((s) => setSiteBrand(s.site_name));
  }, []);

  useEffect(() => {
    const sync = () => setLoggedIn(Boolean(readTokens()?.access));
    sync();
    const onStorage = () => sync();
    window.addEventListener("storage", onStorage);
    window.addEventListener(AUTH_EVENT, sync);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(AUTH_EVENT, sync);
    };
  }, []);

  const tax = useMemo(
    () => Math.round(cartSubtotalPaise * 0.05),
    [cartSubtotalPaise],
  );
  const total = cartSubtotalPaise + tax;

  const finalizeOnlinePayment = useCallback(
    async (
      orderNumericId: number,
      payload: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      },
    ) => {
      await verifyRazorpayPayment(orderNumericId, payload);
      setDoneId(orderNumericId);
      clearCart();
      setBusy(false);
    },
    [clearCart],
  );

  const startRazorpay = useCallback(
    async (orderNumericId: number, checkout: RazorpayCheckout) => {
      await loadRazorpayScript();
      openRazorpayCheckout({
        checkout,
        orderNumericId,
        storeName: siteBrand,
        onSuccess: (payload) =>
          finalizeOnlinePayment(orderNumericId, payload),
        onFailure: (msg) => {
          setError(msg);
          setBusy(false);
        },
        onDismiss: () => {
          setBusy(false);
          setError(
            "Payment was not completed. You can retry from here or pay at the store. " +
              "You’ll also find this order under your account if you already started checkout.",
          );
        },
        onModalOpen: () => setBusy(false),
      });
    },
    [finalizeOnlinePayment, siteBrand],
  );

  async function checkout() {
    if (!readTokens()?.access) {
      setError("Please sign in to place an order.");
      return;
    }
    if (payMethod === "razorpay" && total < 100) {
      setError(
        "Online payments need a minimum total of ₹1.00 (after tax). Add more items or pay at the store.",
      );
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const res = await placeOrder({
        mode: orderMode,
        payment_method: payMethod,
        lines: cart.map((l) => ({
          menu_item_id: l.menuItemId,
          quantity: l.quantity,
        })),
      });

      if (!res.razorpay) {
        setDoneId(res.order.id);
        clearCart();
        setBusy(false);
        return;
      }

      try {
        await startRazorpay(res.order.id, res.razorpay);
      } catch (e) {
        setError(
          e instanceof Error ? e.message : "Could not open payment window.",
        );
        setBusy(false);
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Checkout failed";
      if (msg.toLowerCase().includes("401") || msg.includes("credentials")) {
        setError("Your session expired. Please sign in again.");
      } else {
        setError(msg);
      }
      setBusy(false);
    }
  }

  if (doneId) {
    return (
      <div className="py-16 text-center space-y-4">
        <h1 className="font-display text-4xl text-ink">Order received</h1>
        <p className="text-stone-600">
          Your order #{doneId} is confirmed. We will keep you posted as it
          moves through the kitchen.
        </p>
        <Link
          href="/menu"
          className="inline-flex rounded-full bg-brand px-6 py-2.5 text-white font-semibold"
        >
          Order more
        </Link>
      </div>
    );
  }

  if (!cart.length) {
    return (
      <div className="py-16 text-center space-y-4">
        <h1 className="font-display text-4xl text-ink">Your cart is empty</h1>
        <Link
          href="/menu"
          className="inline-flex rounded-full bg-brand px-6 py-2.5 text-white font-semibold"
        >
          Browse menu
        </Link>
      </div>
    );
  }

  return (
    <div className="py-8 grid lg:grid-cols-3 gap-8">
      <div className="lg:col-span-2 space-y-4">
        <h1 className="font-display text-4xl text-ink mb-2">Cart</h1>
        {cart.map((line) => (
          <div
            key={line.menuItemId}
            className="flex gap-4 rounded-2xl border border-stone-200 bg-white p-4"
          >
            <div className="relative h-24 w-24 rounded-xl overflow-hidden bg-stone-100 shrink-0">
              {line.image ? (
                <img
                  src={line.image}
                  alt=""
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              ) : null}
            </div>
            <div className="flex-1 flex flex-col gap-2">
              <div className="flex justify-between gap-2">
                <h2 className="font-semibold text-ink">{line.name}</h2>
                <p className="font-semibold text-brand">
                  ₹{formatInr(line.pricePaise * line.quantity)}
                </p>
              </div>
              <div className="flex items-center gap-3 text-sm">
                <button
                  type="button"
                  className="h-8 w-8 rounded-full border border-stone-200 font-bold"
                  onClick={() =>
                    setQuantity(line.menuItemId, line.quantity - 1)
                  }
                >
                  −
                </button>
                <span className="font-semibold w-6 text-center">
                  {line.quantity}
                </span>
                <button
                  type="button"
                  className="h-8 w-8 rounded-full border border-stone-200 font-bold"
                  onClick={() =>
                    setQuantity(line.menuItemId, line.quantity + 1)
                  }
                >
                  +
                </button>
                <button
                  type="button"
                  className="ml-auto text-stone-500 text-xs font-semibold"
                  onClick={() => removeLine(line.menuItemId)}
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
      <aside className="space-y-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
          <h2 className="font-semibold text-lg text-ink">Summary</h2>
          <p className="text-sm text-stone-600">
            Mode:{" "}
            <span className="font-semibold text-ink">
              {orderMode === "delivery"
                ? "Delivery"
                : "Dine-in / takeaway"}
            </span>
          </p>
          <div className="border-t border-stone-100 pt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-stone-600">Subtotal</span>
              <span className="font-semibold">₹{formatInr(cartSubtotalPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">Taxes (5%)</span>
              <span className="font-semibold">₹{formatInr(tax)}</span>
            </div>
            <div className="flex justify-between text-base pt-2 border-t border-stone-100">
              <span className="font-semibold">Total</span>
              <span className="font-display text-2xl text-brand">
                ₹{formatInr(total)}
              </span>
            </div>
          </div>

          <div className="border-t border-stone-100 pt-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Payment
            </p>
            <label className="flex cursor-pointer gap-3 rounded-xl border border-stone-200 p-3 has-[:checked]:border-brand has-[:checked]:bg-violet-50/60">
              <input
                type="radio"
                className="mt-1"
                name="pay"
                checked={payMethod === "pay_at_store"}
                onChange={() => setPayMethod("pay_at_store")}
              />
              <span>
                <span className="font-semibold text-ink">
                  Pay at store / on pickup
                </span>
                <span className="block text-xs text-stone-600 mt-0.5 leading-snug">
                  No card or UPI now — settle when you collect or when it’s
                  delivered.
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer gap-3 rounded-xl border border-stone-200 p-3 has-[:checked]:border-brand has-[:checked]:bg-violet-50/60">
              <input
                type="radio"
                className="mt-1"
                name="pay"
                checked={payMethod === "razorpay"}
                onChange={() => setPayMethod("razorpay")}
              />
              <span>
                <span className="font-semibold text-ink">Pay online</span>
                <span className="block text-xs text-stone-600 mt-0.5 leading-snug">
                  Card, UPI, Netbanking via Razorpay. Minimum order total ₹1.00
                  after tax.
                </span>
              </span>
            </label>
          </div>

          {error ? (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          ) : null}

          {!loggedIn ? (
            <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-4 py-3 text-sm text-amber-950 space-y-2">
              <p className="font-semibold">Sign in to checkout</p>
              <p className="text-amber-900/90 text-xs leading-relaxed">
                Orders are tied to your account for confirmation and rewards.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href="/login?next=/cart"
                  className="inline-flex rounded-full bg-brand text-white px-4 py-2 text-xs font-semibold"
                >
                  Sign in
                </Link>
                <Link
                  href="/login?next=/cart"
                  className="inline-flex rounded-full border border-amber-800/30 px-4 py-2 text-xs font-semibold text-amber-950"
                >
                  Create account
                </Link>
              </div>
            </div>
          ) : null}

          <button
            type="button"
            disabled={busy || !loggedIn}
            onClick={checkout}
            className="w-full rounded-full bg-brand text-white py-3 font-semibold hover:bg-brand-dark disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {busy
              ? payMethod === "razorpay"
                ? "Continue to payment…"
                : "Placing order…"
              : payMethod === "razorpay"
                ? "Pay securely"
                : "Place order"}
          </button>
        </div>
      </aside>
    </div>
  );
}
