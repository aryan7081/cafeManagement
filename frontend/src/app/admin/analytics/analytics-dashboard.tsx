"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchAdminAnalyticsSummary,
  fetchAdminOrderQueue,
  fetchAdminOrdersPage,
  fetchAdminTimeseries,
  fetchAdminTopCustomers,
  fetchAdminTopItems,
  fetchProfile,
  readTokens,
} from "@/lib/client-api";
import type {
  AdminAnalyticsSummary,
  AdminOrderRow,
  AdminOrdersPage,
  AdminQueueOrder,
  AdminQueueResponse,
  AdminTimeseriesPoint,
  AdminTopCustomer,
  AdminTopItem,
} from "@/lib/types";

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

function defaultRange() {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - 29);
  return { from: ymd(from), to: ymd(to) };
}

function formatInrPaise(paise: number) {
  return `₹${(paise / 100).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const STATUS_LABEL: Record<string, string> = {
  waiting_payment: "Awaiting payment",
  received: "Received",
  preparing: "Preparing",
  ready: "Ready",
  out_for_delivery: "Out for delivery",
  completed: "Completed",
  cancelled: "Cancelled",
};

function statusLabel(v: string) {
  return STATUS_LABEL[v] ?? v.replace(/_/g, " ");
}

function ModeChip({ mode, count }: { mode: string; count: number }) {
  const label = mode === "delivery" ? "Delivery" : "Dine-in / takeaway";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-1 text-xs font-medium text-stone-700">
      {label}
      <span className="tabular-nums text-stone-500">{count}</span>
    </span>
  );
}

function KpiCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: "default" | "warn" | "good";
}) {
  const accentCls =
    accent === "warn"
      ? "ring-1 ring-amber-200/80 bg-gradient-to-br from-amber-50/90 to-white"
      : accent === "good"
        ? "ring-1 ring-emerald-200/70 bg-gradient-to-br from-emerald-50/80 to-white"
        : "bg-white border border-stone-200/90";
  return (
    <div className={`rounded-2xl p-4 shadow-sm ${accentCls}`}>
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-stone-500 mb-1.5">
        {label}
      </p>
      <p className="font-display text-2xl sm:text-3xl text-ink tabular-nums leading-tight">
        {value}
      </p>
      {hint ? (
        <p className="text-xs text-stone-500 mt-2 leading-snug">{hint}</p>
      ) : null}
    </div>
  );
}

function MiniBars({ series }: { series: AdminTimeseriesPoint[] }) {
  const maxRev = useMemo(
    () => Math.max(1, ...series.map((s) => s.revenue_paise)),
    [series],
  );
  if (series.length === 0) {
    return (
      <div className="h-44 flex items-center justify-center text-sm text-stone-500 border border-dashed border-stone-200 rounded-xl">
        No orders in this range for the chart.
      </div>
    );
  }
  const show = series.slice(-14);
  return (
    <div className="space-y-2">
      <div className="flex items-end gap-1 h-40 px-1">
        {show.map((s) => {
          const h = Math.round((s.revenue_paise / maxRev) * 100);
          return (
            <div
              key={s.date}
              className="flex-1 flex flex-col justify-end group min-w-0"
              title={`${s.date}: ${s.orders} orders · ₹${s.revenue_inr}`}
            >
              <div
                className="w-full rounded-t-md bg-gradient-to-t from-brand-dark to-brand transition-all group-hover:from-ink group-hover:to-stone-700"
                style={{ height: `${Math.max(8, h)}%` }}
              />
            </div>
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] text-stone-500 px-0.5">
        <span>{show[0]?.date.slice(5)}</span>
        <span className="hidden sm:inline">Daily revenue (tail of range)</span>
        <span>{show[show.length - 1]?.date.slice(5)}</span>
      </div>
    </div>
  );
}

function PaymentStaffPill({
  collect,
  label,
}: {
  collect: AdminQueueOrder["payment_collect"] | undefined;
  label: string;
}) {
  const c = collect ?? "other";
  const cls =
    c === "paid_online"
      ? "bg-emerald-100 text-emerald-900 ring-1 ring-emerald-300/70"
      : c === "at_pickup"
        ? "bg-sky-100 text-sky-950 ring-1 ring-sky-300/60"
        : c === "online_pending"
          ? "bg-amber-100 text-amber-950 ring-1 ring-amber-300/70"
          : c === "online_failed"
            ? "bg-red-100 text-red-900 ring-1 ring-red-300/70"
            : "bg-stone-100 text-stone-800 ring-1 ring-stone-300/60";
  return (
    <span
      className={`inline-flex w-fit max-w-[min(100%,220px)] rounded-lg px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide leading-tight ${cls}`}
      title={label}
    >
      {label}
    </span>
  );
}

function QueueOrderCard({
  row,
  variant,
}: {
  row: AdminQueueOrder;
  variant: "prepare" | "hold";
}) {
  const urgent = row.minutes_waiting >= 45;
  const modeLabel = row.mode === "delivery" ? "Delivery" : "Pickup / dine-in";
  return (
    <li
      className={`rounded-2xl border p-4 flex gap-3 shadow-sm ${
        variant === "hold"
          ? "border-amber-200/90 bg-amber-50/60"
          : urgent
            ? "border-orange-200 bg-orange-50/50"
            : "border-stone-200 bg-white"
      }`}
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-display text-xl tabular-nums ${
          variant === "hold"
            ? "bg-amber-200/80 text-amber-950"
            : "bg-brand/15 text-brand-dark"
        }`}
        aria-label={`Queue position ${row.queue_position}`}
      >
        {row.queue_position}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-ink leading-tight">
              #{row.id} · {row.customer_name}
            </p>
            <p className="text-xs text-stone-500 truncate max-w-[280px] mt-0.5">
              {row.customer_email ||
                row.guest_phone ||
                "No email on file"}
            </p>
            <div className="mt-2 space-y-1">
              <PaymentStaffPill
                collect={row.payment_collect}
                label={row.payment_label}
              />
              <p className="text-[11px] text-stone-600 leading-snug">
                {row.payment_detail}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="font-display text-lg text-brand leading-none">
              ₹{row.total_inr}
            </p>
            <p
              className={`text-[11px] font-semibold mt-1 tabular-nums ${
                urgent ? "text-orange-800" : "text-stone-500"
              }`}
            >
              {row.minutes_waiting}m waiting
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700">
            {modeLabel}
          </span>
          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700">
            {statusLabel(row.status)}
          </span>
          {row.store_name ? (
            <span className="rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-medium text-violet-900 truncate max-w-[140px]">
              {row.store_name}
            </span>
          ) : null}
        </div>
        <ul className="text-sm text-stone-800 space-y-0.5 border-t border-stone-200/80 pt-2">
          {row.lines.map((ln, i) => (
            <li key={`${row.id}-${i}`} className="flex justify-between gap-2">
              <span className="truncate">
                <span className="tabular-nums font-medium text-stone-600">
                  {ln.quantity}×
                </span>{" "}
                {ln.name_snapshot}
              </span>
            </li>
          ))}
        </ul>
        {row.mode === "delivery" && row.delivery_summary ? (
          <p className="text-xs text-stone-500 leading-relaxed line-clamp-2">
            <span className="font-semibold text-stone-600">Drop: </span>
            {row.delivery_summary}
          </p>
        ) : null}
        {variant === "hold" ? (
          <p className="text-xs font-medium text-amber-900">
            Hold kitchen — customer must finish payment first.
          </p>
        ) : null}
      </div>
    </li>
  );
}

function OrderQueueSection({
  queue,
  loading,
  onRefresh,
}: {
  queue: AdminQueueResponse | null;
  loading: boolean;
  onRefresh: () => void;
}) {
  const updated = queue
    ? new Date(queue.generated_at).toLocaleString("en-IN", {
        dateStyle: "medium",
        timeStyle: "medium",
      })
    : "";

  return (
    <section className="rounded-2xl border-2 border-stone-900/10 bg-gradient-to-b from-stone-50 to-white shadow-lg overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-stone-200/80 bg-ink text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl tracking-wide">Order queue</h2>
          <p className="text-white/80 text-xs sm:text-sm mt-1 max-w-2xl">
            Oldest orders first in the prep line — same clock for everyone. Payment
            holds stay separate so you don&apos;t start food before the till clears.
            <span className="block mt-1 text-white/70">
              <strong className="text-white/90">Payment:</strong> green = paid online ·
              blue = pay on pickup · amber = still paying online.
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-white/70 hidden sm:inline">
            Updated {loading ? "…" : updated}
          </span>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="rounded-full bg-white text-ink px-4 py-2 text-sm font-semibold hover:bg-brand-yellow transition disabled:opacity-50"
          >
            Refresh
          </button>
        </div>
      </div>
      <div className="p-4 sm:p-6 grid lg:grid-cols-2 gap-6">
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-stone-600">
              Prepare / pack (FIFO)
            </h3>
            <span className="text-xs font-semibold tabular-nums text-stone-500">
              {queue?.counts.prepare_now ?? "—"} active
            </span>
          </div>
          {!queue || loading ? (
            <ul className="space-y-3 animate-pulse">
              {[1, 2, 3].map((i) => (
                <li key={i} className="h-36 rounded-2xl bg-stone-200/70" />
              ))}
            </ul>
          ) : queue.prepare_now.length === 0 ? (
            <p className="text-sm text-stone-500 py-8 text-center border border-dashed border-stone-200 rounded-xl bg-stone-50/50">
              No orders in the prep queue — you&apos;re caught up.
            </p>
          ) : (
            <ol className="space-y-3 list-none">
              {queue.prepare_now.map((row) => (
                <QueueOrderCard key={row.id} row={row} variant="prepare" />
              ))}
            </ol>
          )}
        </div>
        <div>
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold uppercase tracking-[0.12em] text-amber-900">
              Payment hold
            </h3>
            <span className="text-xs font-semibold tabular-nums text-amber-800">
              {queue?.counts.payment_hold ?? "—"} waiting
            </span>
          </div>
          {!queue || loading ? (
            <ul className="space-y-3 animate-pulse">
              {[1, 2].map((i) => (
                <li key={i} className="h-32 rounded-2xl bg-amber-100/50" />
              ))}
            </ul>
          ) : queue.payment_hold.length === 0 ? (
            <p className="text-sm text-stone-500 py-8 text-center border border-dashed border-amber-200 rounded-xl bg-amber-50/30">
              No unpaid checkouts right now.
            </p>
          ) : (
            <ol className="space-y-3 list-none">
              {queue.payment_hold.map((row) => (
                <QueueOrderCard key={row.id} row={row} variant="hold" />
              ))}
            </ol>
          )}
        </div>
      </div>
      <p className="text-center text-[11px] text-stone-400 px-4 pb-4">
        Auto-refreshes about every 30s while this page is open. Tie-breaker: lower
        order # was placed first.
      </p>
    </section>
  );
}

export function AnalyticsDashboard() {
  const router = useRouter();
  const [{ from, to }, setRange] = useState(defaultRange);
  const [draftFrom, setDraftFrom] = useState(from);
  const [draftTo, setDraftTo] = useState(to);

  const [forbidden, setForbidden] = useState(false);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [summary, setSummary] = useState<AdminAnalyticsSummary | null>(null);
  const [series, setSeries] = useState<AdminTimeseriesPoint[]>([]);
  const [topItems, setTopItems] = useState<AdminTopItem[]>([]);
  const [customers, setCustomers] = useState<AdminTopCustomer[]>([]);

  const [ordersPage, setOrdersPage] = useState<AdminOrdersPage | null>(null);
  const [orderPageNum, setOrderPageNum] = useState(1);
  const [orderStatus, setOrderStatus] = useState("");
  const [orderMode, setOrderMode] = useState("");
  const [orderQ, setOrderQ] = useState("");
  const [orderQDeb, setOrderQDeb] = useState("");
  const [expanded, setExpanded] = useState<Set<number>>(new Set());

  const [staffOk, setStaffOk] = useState(false);
  const [queue, setQueue] = useState<AdminQueueResponse | null>(null);
  const [queueLoading, setQueueLoading] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setOrderQDeb(orderQ), 420);
    return () => clearTimeout(t);
  }, [orderQ]);

  useEffect(() => {
    if (!readTokens()?.access) {
      router.replace(`/login?next=${encodeURIComponent("/admin/analytics")}`);
    }
  }, [router]);

  const loadCore = useCallback(async () => {
    if (!readTokens()?.access) return;
    setLoading(true);
    setLoadErr(null);
    setForbidden(false);
    try {
      const p = await fetchProfile();
      if (!p.is_staff && !p.is_superuser) {
        setForbidden(true);
        setStaffOk(false);
        setLoading(false);
        return;
      }
      setForbidden(false);
      setStaffOk(true);
      const [sum, ts, ti, tc] = await Promise.all([
        fetchAdminAnalyticsSummary(from, to),
        fetchAdminTimeseries(from, to),
        fetchAdminTopItems(from, to, 14),
        fetchAdminTopCustomers(from, to, 20),
      ]);
      setSummary(sum);
      setSeries(ts.series);
      setTopItems(ti.items);
      setCustomers(tc.customers);
    } catch (e) {
      const msg =
        e instanceof Error
          ? e.message
          : "Could not load analytics. Try signing in again.";
      if (/403|forbidden|privileges|staff/i.test(msg)) {
        setForbidden(true);
        setStaffOk(false);
      } else setLoadErr(msg);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  const loadQueue = useCallback(async () => {
    if (!readTokens()?.access || !staffOk) return;
    setQueueLoading(true);
    try {
      setQueue(await fetchAdminOrderQueue());
    } catch {
      /* retain last good snapshot */
    } finally {
      setQueueLoading(false);
    }
  }, [staffOk]);

  useEffect(() => {
    if (!staffOk) return;
    void loadQueue();
    const id = window.setInterval(() => void loadQueue(), 28000);
    return () => clearInterval(id);
  }, [staffOk, loadQueue]);

  const loadOrders = useCallback(async () => {
    if (!readTokens()?.access || forbidden) return;
    try {
      const data = await fetchAdminOrdersPage(from, to, orderPageNum, {
        status: orderStatus || undefined,
        mode: orderMode || undefined,
        q: orderQDeb || undefined,
      });
      setOrdersPage(data);
    } catch {
      setOrdersPage(null);
    }
  }, [
    from,
    to,
    orderPageNum,
    orderStatus,
    orderMode,
    orderQDeb,
    forbidden,
  ]);

  useEffect(() => {
    void loadCore();
  }, [loadCore]);

  useEffect(() => {
    if (!forbidden) void loadOrders();
  }, [loadOrders, forbidden]);

  useEffect(() => {
    setOrderPageNum(1);
  }, [from, to, orderStatus, orderMode, orderQDeb]);

  function applyRange() {
    setRange({ from: draftFrom, to: draftTo });
  }

  function setPreset(days: number) {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - (days - 1));
    const f = ymd(start);
    const t = ymd(end);
    setDraftFrom(f);
    setDraftTo(t);
    setRange({ from: f, to: t });
  }

  function toggleRow(id: number) {
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }

  if (forbidden) {
    return (
      <div className="py-16 max-w-lg mx-auto text-center space-y-4">
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 text-2xl">
          🔒
        </div>
        <h1 className="font-display text-3xl text-ink">Staff access only</h1>
        <p className="text-stone-600 text-sm leading-relaxed">
          This analytics workspace is limited to store administrators. If you
          need access, ask someone with Django admin rights to mark your account
          as <strong className="font-semibold">Staff</strong>.
        </p>
        <div className="flex flex-wrap gap-3 justify-center pt-2">
          <Link
            href="/account"
            className="rounded-full bg-brand text-white px-5 py-2.5 text-sm font-semibold"
          >
            Back to account
          </Link>
          <Link
            href="/"
            className="rounded-full border border-stone-300 px-5 py-2.5 text-sm font-semibold text-ink"
          >
            Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="py-6 sm:py-8 space-y-8">
      <header className="flex flex-col lg:flex-row lg:items-end gap-4 lg:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand mb-2">
            Operations
          </p>
          <h1 className="font-display text-4xl sm:text-5xl text-ink leading-tight">
            Store analytics
          </h1>
          <p className="text-stone-600 text-sm mt-2 max-w-xl">
            Revenue, orders, and customer signals for the window you choose —
            optimized for daily standups and weekly reviews.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {([7, 30, 90] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setPreset(d)}
              className="rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-brand/50 hover:text-brand transition"
            >
              Last {d} days
            </button>
          ))}
        </div>
      </header>

      <section className="rounded-2xl border border-stone-200 bg-stone-50/80 p-4 sm:p-5 shadow-inner space-y-4">
        <div className="flex flex-col sm:flex-row flex-wrap gap-3 sm:items-end">
          <label className="text-sm font-semibold text-ink">
            From
            <input
              type="date"
              className="mt-1 block w-full sm:w-40 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
              value={draftFrom}
              onChange={(e) => setDraftFrom(e.target.value)}
            />
          </label>
          <label className="text-sm font-semibold text-ink">
            To
            <input
              type="date"
              className="mt-1 block w-full sm:w-40 rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm"
              value={draftTo}
              onChange={(e) => setDraftTo(e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={applyRange}
            className="rounded-full bg-ink text-white px-5 py-2.5 text-sm font-semibold hover:bg-stone-800 transition sm:mb-0.5"
          >
            Apply range
          </button>
          <p className="text-xs text-stone-500 sm:ml-auto self-center">
            Range: <span className="font-mono">{from}</span> →{" "}
            <span className="font-mono">{to}</span> (IST calendar days)
          </p>
        </div>
      </section>

      {staffOk ? (
        <OrderQueueSection
          queue={queue}
          loading={queueLoading}
          onRefresh={() => void loadQueue()}
        />
      ) : null}

      {loadErr ? (
        <div
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          role="alert"
        >
          {loadErr}{" "}
          <button
            type="button"
            className="font-semibold underline ml-1"
            onClick={() => void loadCore()}
          >
            Retry
          </button>
        </div>
      ) : null}

      {loading && !summary ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-2xl bg-stone-200/80"
            />
          ))}
        </div>
      ) : summary ? (
        <>
          {summary.orders_waiting_payment > 0 ? (
            <div className="rounded-xl border border-amber-300/80 bg-amber-50 px-4 py-3 text-sm text-amber-950 flex flex-wrap items-center gap-2 justify-between">
              <span>
                <strong className="font-semibold">
                  {summary.orders_waiting_payment}
                </strong>{" "}
                order(s) waiting for online payment — check unpaid orders in
                Django admin or nudge customers to finish checkout.
              </span>
            </div>
          ) : null}

          <section className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <KpiCard
              label="Gross sales"
              value={`₹${summary.revenue_inr}`}
              hint="Excludes cancelled orders"
              accent="good"
            />
            <KpiCard
              label="Orders"
              value={String(summary.orders_active)}
              hint={`${summary.orders_cancelled} cancelled · ${summary.orders_total} total touched`}
            />
            <KpiCard
              label="Avg order"
              value={`₹${summary.avg_order_value_inr}`}
              hint="Active orders only"
            />
            <KpiCard
              label="Accounts"
              value={String(summary.unique_customers_with_account)}
              hint="Signed-in customers with ≥1 order"
            />
            <KpiCard
              label="Paid online"
              value={`₹${summary.online_paid_inr}`}
              hint="Razorpay: captured total in range"
            />
            <KpiCard
              label="Mix"
              value={`${summary.by_mode.delivery ?? 0} · ${summary.by_mode.dine_in ?? 0}`}
              hint="Delivery vs dine-in counts"
            />
          </section>

          <section className="grid lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="font-display text-xl text-ink mb-4">
                Revenue trend
              </h2>
              <MiniBars series={series} />
            </div>
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3">
              <h2 className="font-display text-xl text-ink">Fulfillment mix</h2>
              <div className="flex flex-wrap gap-2">
                <ModeChip
                  mode="delivery"
                  count={summary.by_mode.delivery ?? 0}
                />
                <ModeChip
                  mode="dine_in"
                  count={summary.by_mode.dine_in ?? 0}
                />
              </div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 pt-2">
                Payment rails
              </h3>
              <ul className="text-sm space-y-1.5 text-stone-700">
                <li className="flex justify-between">
                  <span>Pay at store</span>
                  <span className="tabular-nums font-medium">
                    {summary.by_payment_method.pay_at_store ?? 0}
                  </span>
                </li>
                <li className="flex justify-between">
                  <span>Razorpay</span>
                  <span className="tabular-nums font-medium">
                    {summary.by_payment_method.razorpay ?? 0}
                  </span>
                </li>
              </ul>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 pt-2">
                Pipeline
              </h3>
              <ul className="text-xs space-y-1 text-stone-600 max-h-32 overflow-y-auto pr-1">
                {Object.entries(summary.by_status)
                  .sort((a, b) => b[1] - a[1])
                  .map(([k, c]) => (
                    <li key={k} className="flex justify-between gap-2">
                      <span>{statusLabel(k)}</span>
                      <span className="tabular-nums shrink-0">{c}</span>
                    </li>
                  ))}
              </ul>
            </div>
          </section>

          <section className="grid lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
                <h2 className="font-display text-xl text-ink">Top items</h2>
                <span className="text-xs text-stone-500">By revenue</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50/90 text-left text-xs font-bold uppercase tracking-wide text-stone-500">
                      <th className="px-4 py-3">Item</th>
                      <th className="px-4 py-3 text-right">Units</th>
                      <th className="px-4 py-3 text-right">Revenue</th>
                      <th className="px-4 py-3 text-right hidden sm:table-cell">
                        Orders
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {topItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-8 text-center text-stone-500"
                        >
                          No line items in this range.
                        </td>
                      </tr>
                    ) : (
                      topItems.map((row, idx) => (
                        <tr
                          key={row.name + idx}
                          className="border-t border-stone-100 hover:bg-stone-50/50"
                        >
                          <td className="px-4 py-3 font-medium text-ink max-w-[200px] truncate">
                            {row.name}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {row.units_sold}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums text-brand font-semibold">
                            ₹{row.revenue_inr}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums hidden sm:table-cell text-stone-600">
                            {row.orders_count}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
              <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
                <h2 className="font-display text-xl text-ink">
                  Top customers
                </h2>
                <span className="text-xs text-stone-500">Signed-in only</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-stone-50/90 text-left text-xs font-bold uppercase tracking-wide text-stone-500">
                      <th className="px-4 py-3">Customer</th>
                      <th className="px-4 py-3 text-right">Orders</th>
                      <th className="px-4 py-3 text-right">Spent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-4 py-8 text-center text-stone-500"
                        >
                          No registered customers with orders in this range.
                        </td>
                      </tr>
                    ) : (
                      customers.map((c) => (
                        <tr
                          key={c.user_id}
                          className="border-t border-stone-100 hover:bg-stone-50/50"
                        >
                          <td className="px-4 py-3">
                            <p className="font-medium text-ink truncate max-w-[220px]">
                              {c.name}
                            </p>
                            <p className="text-xs text-stone-500 truncate max-w-[240px]">
                              {c.email}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">
                            {c.orders}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums font-semibold text-brand">
                            ₹{c.spent_inr}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      ) : null}

      <section className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 sm:px-5 py-4 border-b border-stone-100 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl text-ink">All orders</h2>
            <p className="text-xs text-stone-500 mt-0.5">
              Tap a row to expand line items. PII stays in your environment —
              treat exports responsibly.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="search"
              placeholder="Search email / name…"
              className="rounded-xl border border-stone-200 px-3 py-2 text-sm min-w-[200px]"
              value={orderQ}
              onChange={(e) => setOrderQ(e.target.value)}
            />
            <select
              className="rounded-xl border border-stone-200 px-3 py-2 text-sm bg-white"
              value={orderStatus}
              onChange={(e) => setOrderStatus(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="waiting_payment">Awaiting payment</option>
              <option value="received">Received</option>
              <option value="preparing">Preparing</option>
              <option value="ready">Ready</option>
              <option value="out_for_delivery">Out for delivery</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select
              className="rounded-xl border border-stone-200 px-3 py-2 text-sm bg-white"
              value={orderMode}
              onChange={(e) => setOrderMode(e.target.value)}
            >
              <option value="">All modes</option>
              <option value="delivery">Delivery</option>
              <option value="dine_in">Dine-in / takeaway</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[860px]">
            <thead>
              <tr className="bg-stone-50 text-left text-xs font-bold uppercase tracking-wide text-stone-500">
                <th className="px-3 py-3 w-8" aria-hidden />
                <th className="px-3 py-3">Order</th>
                <th className="px-3 py-3">Customer</th>
                <th className="px-3 py-3 hidden md:table-cell">Store</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 hidden lg:table-cell">Payment</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-3 py-3 hidden sm:table-cell">When</th>
              </tr>
            </thead>
            <tbody>
              {!ordersPage ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-stone-500">
                    Loading orders…
                  </td>
                </tr>
              ) : ordersPage.results.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-stone-500">
                    No orders match your filters.
                  </td>
                </tr>
              ) : (
                ordersPage.results.map((o) => (
                  <OrderTableRows
                    key={o.id}
                    o={o}
                    expanded={expanded.has(o.id)}
                    onToggle={() => toggleRow(o.id)}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        {ordersPage && ordersPage.count > 0 ? (
          <div className="px-4 py-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600">
            <span>
              Page {orderPageNum} · {ordersPage.count} orders
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={!ordersPage.previous}
                onClick={() => setOrderPageNum((p) => Math.max(1, p - 1))}
                className="rounded-full border border-stone-200 px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={!ordersPage.next}
                onClick={() => setOrderPageNum((p) => p + 1)}
                className="rounded-full border border-stone-200 px-3 py-1.5 font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>

      <p className="text-center text-xs text-stone-400 pb-8">
        Analytics reflect your selected dates in the server timezone (
        <span className="font-mono">Asia/Kolkata</span>). For accounting, export
        from your payment provider.
      </p>
    </div>
  );
}

function OrderTableRows({
  o,
  expanded,
  onToggle,
}: {
  o: AdminOrderRow;
  expanded: boolean;
  onToggle: () => void;
}) {
  const when = new Date(o.created_at).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <>
      <tr
        className="border-t border-stone-100 hover:bg-amber-50/40 cursor-pointer transition"
        onClick={onToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        tabIndex={0}
        role="button"
        aria-expanded={expanded}
      >
        <td className="px-3 py-3 text-stone-400 tabular-nums">{expanded ? "▼" : "▶"}</td>
        <td className="px-3 py-3 font-semibold text-ink">#{o.id}</td>
        <td className="px-3 py-3">
          <p className="font-medium text-ink">{o.user_display_name}</p>
          <p className="text-xs text-stone-500 truncate max-w-[200px]">
            {o.user_email || o.guest_email || "—"}
          </p>
        </td>
        <td className="px-3 py-3 text-stone-600 hidden md:table-cell text-xs max-w-[140px] truncate">
          {o.store_name || "—"}
        </td>
        <td className="px-3 py-3">
          <span className="inline-block rounded-lg bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-800">
            {statusLabel(o.status)}
          </span>
        </td>
        <td className="px-3 py-3 hidden lg:table-cell align-top">
          <PaymentStaffPill
            collect={o.payment_collect}
            label={
              o.payment_label ??
              (o.payment_method === "pay_at_store"
                ? "Pay on pickup / at store"
                : o.payment_status === "paid"
                  ? "Paid online"
                  : o.payment_status === "pending"
                    ? "Awaiting online payment"
                    : o.payment_status === "failed"
                      ? "Online payment failed"
                      : "Payment")
            }
          />
          {o.payment_detail ? (
            <p className="text-[10px] text-stone-500 mt-1 max-w-[160px] leading-snug">
              {o.payment_detail}
            </p>
          ) : null}
        </td>
        <td className="px-3 py-3 text-right font-semibold tabular-nums text-brand">
          {formatInrPaise(o.total_paise)}
        </td>
        <td className="px-3 py-3 text-stone-500 text-xs hidden sm:table-cell">
          {when}
        </td>
      </tr>
      {expanded ? (
        <tr className="bg-stone-50/80">
          <td colSpan={8} className="px-4 py-3">
            <ul className="text-xs space-y-1.5 text-stone-700">
              {o.lines.map((ln) => (
                <li
                  key={ln.id}
                  className="flex flex-wrap justify-between gap-2 border-b border-stone-200/80 pb-1.5 last:border-0"
                >
                  <span>
                    {ln.quantity}× {ln.name_snapshot}
                  </span>
                  <span className="tabular-nums text-stone-600">
                    {formatInrPaise(ln.line_total_paise)}
                  </span>
                </li>
              ))}
              {o.delivery_address_snapshot ? (
                <li className="pt-2 text-stone-500">
                  <span className="font-semibold text-stone-700">Address: </span>
                  {o.delivery_address_snapshot}
                </li>
              ) : null}
            </ul>
          </td>
        </tr>
      ) : null}
    </>
  );
}
