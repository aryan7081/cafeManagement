"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  createAddress,
  createRazorpayPaymentSession,
  fetchAddresses,
  fetchOrderHistory,
  fetchProfile,
  fetchSiteSettings,
  readTokens,
  updateProfile,
  verifyRazorpayPayment,
  writeTokens,
} from "@/lib/client-api";
import {
  loadRazorpayScript,
  openRazorpayCheckout,
} from "@/lib/razorpay-checkout";
import type { Order, SavedAddress } from "@/lib/types";
import { notifyAuthChanged } from "@/lib/auth-events";
import { SITE_SETTINGS_FALLBACK } from "@/lib/site-settings-fallback";

type Tab = "hub" | "orders" | "addresses";

export default function AccountPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("hub");
  const [profile, setProfile] = useState<Awaited<
    ReturnType<typeof fetchProfile>
  > | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [phoneDraft, setPhoneDraft] = useState("");
  const [firstNameDraft, setFirstNameDraft] = useState("");
  const [lastNameDraft, setLastNameDraft] = useState("");
  const [paymentBusyId, setPaymentBusyId] = useState<number | null>(null);
  const [paymentMsg, setPaymentMsg] = useState<string | null>(null);
  const [addr, setAddr] = useState({
    label: "Home",
    line1: "",
    line2: "",
    city: "",
    pincode: "",
    is_default: true,
  });
  const [siteBrand, setSiteBrand] = useState(SITE_SETTINGS_FALLBACK.site_name);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!readTokens()?.access) {
      router.replace("/login");
      return;
    }
    (async () => {
      try {
        const [p, o, a, settings] = await Promise.all([
          fetchProfile(),
          fetchOrderHistory(),
          fetchAddresses(),
          fetchSiteSettings(),
        ]);
        setProfile(p);
        setSiteBrand(settings.site_name);
        setPhoneDraft(p.phone ?? "");
        setFirstNameDraft(p.first_name ?? "");
        setLastNameDraft(p.last_name ?? "");
        setOrders(o);
        setAddresses(a);
      } catch {
        writeTokens(null);
        notifyAuthChanged();
        router.replace("/login");
      }
    })();
  }, [router]);

  async function saveProfile() {
    setError(null);
    try {
      const p = await updateProfile({
        phone: phoneDraft,
        first_name: firstNameDraft,
        last_name: lastNameDraft,
      });
      setProfile(p);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update profile");
    }
  }

  async function resumeOnlinePayment(orderId: number) {
    setPaymentMsg(null);
    setPaymentBusyId(orderId);
    try {
      const session = await createRazorpayPaymentSession(orderId);
      if (!session.razorpay) {
        throw new Error("Could not start a payment session.");
      }
      await loadRazorpayScript();
      openRazorpayCheckout({
        checkout: session.razorpay,
        orderNumericId: orderId,
        storeName: siteBrand,
        onSuccess: async (payload) => {
          try {
            await verifyRazorpayPayment(orderId, payload);
            setOrders(await fetchOrderHistory());
            setPaymentMsg(
              `Order #${orderId} paid. Thank you — we'll start preparing it soon.`,
            );
          } catch (err) {
            setPaymentMsg(
              err instanceof Error
                ? err.message
                : "Could not confirm payment. If you were charged, wait a minute or contact support with your order number.",
            );
          } finally {
            setPaymentBusyId(null);
          }
        },
        onFailure: (msg) => {
          setPaymentMsg(msg);
          setPaymentBusyId(null);
        },
        onDismiss: () => setPaymentBusyId(null),
        onModalOpen: () => setPaymentBusyId(null),
      });
    } catch (e) {
      setPaymentMsg(
        e instanceof Error ? e.message : "Could not resume payment.",
      );
      setPaymentBusyId(null);
    }
  }

  async function saveAddress(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const created = await createAddress(addr);
      setAddresses((prev) => [created, ...prev]);
      setAddr({
        label: "Home",
        line1: "",
        line2: "",
        city: "",
        pincode: "",
        is_default: false,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save address");
    }
  }

  function logout() {
    writeTokens(null);
    notifyAuthChanged();
    router.replace("/");
  }

  if (!profile) {
    return (
      <div className="py-20 text-center text-stone-500 text-sm">
        Loading your account…
      </div>
    );
  }

  return (
    <div className="py-8 grid lg:grid-cols-[220px_1fr] gap-8">
      <aside className="space-y-2 lg:sticky lg:top-24 self-start">
        <p className="text-xs font-bold uppercase tracking-wide text-stone-400 mb-2">
          Account
        </p>
        {(
          [
            ["hub", "Rewards hub"],
            ["orders", "Recent orders"],
            ["addresses", "Saved addresses"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`w-full text-left rounded-xl px-3 py-2 text-sm font-semibold ${
              tab === id
                ? "bg-brand text-white"
                : "text-stone-600 hover:bg-stone-100"
            }`}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          onClick={logout}
          className="w-full text-left rounded-xl px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
        >
          Logout
        </button>
      </aside>
      <div className="space-y-6">
        {error ? (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}

        {tab === "hub" ? (
          <section className="space-y-4">
            <h1 className="font-display text-4xl text-ink">Rewards hub</h1>
            <div className="rounded-3xl border border-stone-200 bg-white p-6 flex flex-col gap-2">
              <p className="text-sm text-stone-500">Signed in as</p>
              <p className="text-xl font-semibold text-ink">
                {profile.full_name || profile.email}
              </p>
              <p className="text-sm text-stone-600">{profile.email}</p>
              <div className="mt-4 rounded-2xl bg-brand/5 border border-brand/20 p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs uppercase font-bold text-brand">
                    Loyalty balance
                  </p>
                  <p className="font-display text-3xl text-brand">
                    {profile.loyalty_points} pts
                  </p>
                </div>
                <span className="text-3xl">★</span>
              </div>
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-3">
              <h2 className="font-semibold text-lg">Your details</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="block text-sm font-semibold text-ink sm:col-span-2">
                  First name
                  <input
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-normal"
                    value={firstNameDraft}
                    onChange={(e) => setFirstNameDraft(e.target.value)}
                    autoComplete="given-name"
                  />
                </label>
                <label className="block text-sm font-semibold text-ink sm:col-span-2">
                  Last name
                  <input
                    className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm font-normal"
                    value={lastNameDraft}
                    onChange={(e) => setLastNameDraft(e.target.value)}
                    autoComplete="family-name"
                  />
                </label>
              </div>
              <h2 className="font-semibold text-lg pt-2">Phone number</h2>
              <input
                className="w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
                value={phoneDraft}
                onChange={(e) => setPhoneDraft(e.target.value)}
              />
              <button
                type="button"
                onClick={saveProfile}
                className="rounded-full bg-brand text-white px-5 py-2 text-sm font-semibold"
              >
                Save
              </button>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              {profile?.is_staff || profile?.is_superuser ? (
                <Link
                  href="/admin/analytics"
                  className="sm:col-span-2 rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-white p-5 hover:border-violet-300 hover:shadow-md transition flex flex-col gap-1"
                >
                  <p className="font-display text-xl text-violet-950">
                    Store analytics
                  </p>
                  <p className="text-sm text-violet-800/90">
                    Revenue trends, top items, customers, and every order in one
                    workspace.
                  </p>
                  <span className="text-xs font-bold uppercase tracking-wider text-violet-600 mt-1">
                    Open dashboard →
                  </span>
                </Link>
              ) : null}
              <Link
                href="/support"
                className="rounded-2xl border border-stone-200 bg-white p-4 hover:border-brand/40 transition"
              >
                <p className="font-semibold">FAQ&apos;s &amp; support</p>
                <p className="text-xs text-stone-500 mt-1">
                  Ordering, refunds, allergen questions
                </p>
              </Link>
              <Link
                href="/stores"
                className="rounded-2xl border border-stone-200 bg-white p-4 hover:border-brand/40 transition"
              >
                <p className="font-semibold">Visit us</p>
                <p className="text-xs text-stone-500 mt-1">
                  Hours, directions, contact
                </p>
              </Link>
            </div>
          </section>
        ) : null}

        {tab === "orders" ? (
          <section className="space-y-4">
            <h1 className="font-display text-4xl text-ink">Recent orders</h1>
            {paymentMsg ? (
              <p
                className="rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-800"
                role="status"
              >
                {paymentMsg}
              </p>
            ) : null}
            {orders.length === 0 ? (
              <p className="text-stone-600 text-sm">
                No orders yet — start with something from the{" "}
                <Link href="/menu" className="text-brand font-semibold">
                  menu
                </Link>
                .
              </p>
            ) : (
              <ul className="space-y-3">
                {orders.map((o) => {
                  const awaitingOnline =
                    o.payment_method === "razorpay" &&
                    o.payment_status === "pending" &&
                    o.status === "waiting_payment";
                  const payLabel =
                    o.payment_method === "pay_at_store"
                      ? "Pay at pickup / store"
                      : o.payment_status === "paid"
                        ? "Paid online"
                        : awaitingOnline
                          ? "Payment required"
                          : "Online payment";
                  return (
                  <li
                    key={o.id}
                    className="rounded-2xl border border-stone-200 bg-white p-4"
                  >
                    <div className="flex justify-between gap-2 flex-wrap">
                      <p className="font-semibold">Order #{o.id}</p>
                      <span
                        className={`text-xs font-semibold uppercase px-2 py-0.5 rounded-full ${
                          awaitingOnline
                            ? "bg-amber-100 text-amber-900"
                            : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {payLabel}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2 mt-1">
                      <p className="text-xs text-stone-500">
                        {new Date(o.created_at).toLocaleString()}
                      </p>
                      <p className="text-xs uppercase text-stone-500">
                        {o.status.replace(/_/g, " ")}
                      </p>
                    </div>
                    <p className="text-sm text-stone-600 mt-2">
                      {(o.lines ?? [])
                        .map((l) => `${l.quantity}× ${l.name_snapshot}`)
                        .join(", ")}
                    </p>
                    <p className="font-semibold text-brand mt-2">
                      ₹{(o.total_paise / 100).toFixed(2)}
                    </p>
                    {awaitingOnline ? (
                      <button
                        type="button"
                        disabled={paymentBusyId === o.id}
                        className="mt-3 w-full sm:w-auto rounded-full bg-brand text-white px-5 py-2 text-sm font-semibold disabled:opacity-60"
                        onClick={() => resumeOnlinePayment(o.id)}
                      >
                        {paymentBusyId === o.id
                          ? "Opening Razorpay…"
                          : "Complete payment"}
                      </button>
                    ) : null}
                  </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}

        {tab === "addresses" ? (
          <section className="space-y-4">
            <h1 className="font-display text-4xl text-ink">
              Saved addresses
            </h1>
            <form
              onSubmit={saveAddress}
              className="rounded-2xl border border-stone-200 bg-white p-5 grid sm:grid-cols-2 gap-3 text-sm"
            >
              <label className="sm:col-span-2 font-semibold">
                Label
                <input
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
                  value={addr.label}
                  onChange={(e) => setAddr({ ...addr, label: e.target.value })}
                />
              </label>
              <label className="sm:col-span-2 font-semibold">
                Address line 1
                <input
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
                  value={addr.line1}
                  onChange={(e) => setAddr({ ...addr, line1: e.target.value })}
                  required
                />
              </label>
              <label className="sm:col-span-2 font-semibold">
                Address line 2
                <input
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
                  value={addr.line2}
                  onChange={(e) => setAddr({ ...addr, line2: e.target.value })}
                />
              </label>
              <label className="font-semibold">
                City
                <input
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
                  value={addr.city}
                  onChange={(e) => setAddr({ ...addr, city: e.target.value })}
                  required
                />
              </label>
              <label className="font-semibold">
                PIN code
                <input
                  className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2"
                  value={addr.pincode}
                  onChange={(e) =>
                    setAddr({ ...addr, pincode: e.target.value })
                  }
                  required
                />
              </label>
              <label className="sm:col-span-2 flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={addr.is_default}
                  onChange={(e) =>
                    setAddr({ ...addr, is_default: e.target.checked })
                  }
                />
                Set as default
              </label>
              <button
                type="submit"
                className="sm:col-span-2 rounded-full bg-brand text-white py-2.5 font-semibold"
              >
                Save address
              </button>
            </form>
            <ul className="space-y-2">
              {addresses.map((a) => (
                <li
                  key={a.id}
                  className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-sm"
                >
                  <p className="font-semibold">
                    {a.label}{" "}
                    {a.is_default ? (
                      <span className="text-xs text-brand">(default)</span>
                    ) : null}
                  </p>
                  <p className="text-stone-600">
                    {a.line1}
                    {a.line2 ? `, ${a.line2}` : ""}
                  </p>
                  <p className="text-stone-600">
                    {a.city} — {a.pincode}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
