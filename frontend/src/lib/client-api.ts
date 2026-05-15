import type {
  AdminAnalyticsSummary,
  AdminOrdersPage,
  AdminQueueResponse,
  AdminTimeseriesPoint,
  AdminTopCustomer,
  AdminTopItem,
  AuthTokens,
  CartLine,
  Order,
  OrderMode,
  AccountProfile,
  PaymentMethod,
  PlaceOrderResponse,
  SavedAddress,
  SiteSettings,
} from "@/lib/types";
import { getPublicApiBase } from "@/lib/config";
import { SITE_SETTINGS_FALLBACK } from "@/lib/site-settings-fallback";

const TOKEN_KEY = "cafecms_tokens";

export function readTokens(): AuthTokens | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthTokens;
  } catch {
    return null;
  }
}

export function writeTokens(tokens: AuthTokens | null) {
  if (typeof window === "undefined") return;
  if (!tokens) localStorage.removeItem(TOKEN_KEY);
  else localStorage.setItem(TOKEN_KEY, JSON.stringify(tokens));
}

function formatApiErrorBody(text: string): string {
  try {
    const j = JSON.parse(text) as Record<string, unknown>;
    if (typeof j.detail === "string") return j.detail;
    if (Array.isArray(j.detail)) return j.detail.map(String).join(" ");
    const lines: string[] = [];
    for (const [key, val] of Object.entries(j)) {
      if (key === "detail" || val === undefined) continue;
      if (Array.isArray(val)) lines.push(`${val.map(String).join(" ")}`);
      else if (typeof val === "string") lines.push(val);
    }
    if (lines.length) return lines.join(" ");
  } catch {
    /* plain text */
  }
  return text || "Request failed";
}

export async function clientApiFetch<T>(
  path: string,
  init: RequestInit & { auth?: boolean; json?: unknown } = {},
): Promise<T> {
  const { auth, json, headers, ...rest } = init;
  const url = `${getPublicApiBase()}${path.startsWith("/") ? path : `/${path}`}`;
  const mergedHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...(headers as Record<string, string>),
  };
  if (auth) {
    const t = readTokens();
    if (t?.access) mergedHeaders.Authorization = `Bearer ${t.access}`;
  }
  const res = await fetch(url, {
    ...rest,
    method: rest.method ?? (json !== undefined ? "POST" : "GET"),
    headers: mergedHeaders,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(formatApiErrorBody(text) || `Request failed (${res.status})`);
  }
  if (!text) return {} as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    return {} as T;
  }
}

const CART_KEY = "cafecms_cart";
const MODE_KEY = "cafecms_order_mode";

export function readCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as CartLine[];
  } catch {
    return [];
  }
}

export function writeCart(lines: CartLine[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(CART_KEY, JSON.stringify(lines));
}

export function readOrderMode(): OrderMode {
  if (typeof window === "undefined") return "delivery";
  const v = localStorage.getItem(MODE_KEY);
  return v === "dine_in" ? "dine_in" : "delivery";
}

export function writeOrderMode(mode: OrderMode) {
  if (typeof window === "undefined") return;
  localStorage.setItem(MODE_KEY, mode);
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  try {
    return await clientApiFetch<SiteSettings>("/settings/");
  } catch {
    return SITE_SETTINGS_FALLBACK;
  }
}

/** Exchange Google GIS credential JWT for API JWT access + refresh tokens. */
export async function googleAuthRequest(idToken: string) {
  return clientApiFetch<AuthTokens>("/auth/google/", {
    method: "POST",
    json: { id_token: idToken.trim() },
  });
}

export async function fetchProfile() {
  return clientApiFetch<AccountProfile>("/account/me/", { auth: true });
}

export async function updateProfile(payload: {
  phone?: string;
  first_name?: string;
  last_name?: string;
}) {
  return clientApiFetch<AccountProfile>("/account/me/", {
    method: "PATCH",
    auth: true,
    json: payload,
  });
}

export async function fetchAddresses() {
  return clientApiFetch<SavedAddress[]>("/addresses/", { auth: true });
}

export async function createAddress(payload: Partial<SavedAddress>) {
  return clientApiFetch<SavedAddress>("/addresses/", {
    method: "POST",
    auth: true,
    json: payload,
  });
}

export async function fetchOrderHistory(): Promise<Order[]> {
  const data = await clientApiFetch<Order[] | { results: Order[] }>(
    "/orders/history/",
    { auth: true },
  );
  if (Array.isArray(data)) return data;
  if (data && "results" in data && Array.isArray(data.results)) return data.results;
  return [];
}

export async function placeOrder(payload: {
  mode: OrderMode;
  store_id?: number | null;
  payment_method: PaymentMethod;
  lines: { menu_item_id: number; quantity: number }[];
}) {
  return clientApiFetch<PlaceOrderResponse>("/orders/", {
    method: "POST",
    json: payload,
    auth: true,
  });
}

export async function verifyRazorpayPayment(
  orderId: number,
  body: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  },
) {
  return clientApiFetch<{ order: Order }>(
    `/orders/${orderId}/payments/razorpay/verify/`,
    { method: "POST", json: body, auth: true },
  );
}

/** New Razorpay Checkout session for an unpaid online order (resume / retry). */
export async function createRazorpayPaymentSession(orderId: number) {
  return clientApiFetch<PlaceOrderResponse>(
    `/orders/${orderId}/payments/razorpay/session/`,
    { method: "POST", auth: true },
  );
}

function adminQuery(
  from: string,
  to: string,
  extra: Record<string, string> = {},
) {
  return new URLSearchParams({ from, to, ...extra }).toString();
}

export async function fetchAdminOrderQueue(storeId?: number | null) {
  const path =
    storeId != null && storeId > 0
      ? `/admin/analytics/queue/?store_id=${encodeURIComponent(String(storeId))}`
      : `/admin/analytics/queue/`;
  return clientApiFetch<AdminQueueResponse>(path, { auth: true });
}

export async function fetchAdminAnalyticsSummary(from: string, to: string) {
  return clientApiFetch<AdminAnalyticsSummary>(
    `/admin/analytics/summary/?${adminQuery(from, to)}`,
    { auth: true },
  );
}

export async function fetchAdminTimeseries(from: string, to: string) {
  return clientApiFetch<{
    date_range: { from: string; to: string };
    series: AdminTimeseriesPoint[];
  }>(`/admin/analytics/timeseries/?${adminQuery(from, to)}`, { auth: true });
}

export async function fetchAdminTopItems(from: string, to: string, limit = 12) {
  return clientApiFetch<{ items: AdminTopItem[] }>(
    `/admin/analytics/top-items/?${adminQuery(from, to, { limit: String(limit) })}`,
    { auth: true },
  );
}

export async function fetchAdminTopCustomers(
  from: string,
  to: string,
  limit = 15,
) {
  return clientApiFetch<{ customers: AdminTopCustomer[] }>(
    `/admin/analytics/customers/?${adminQuery(from, to, { limit: String(limit) })}`,
    { auth: true },
  );
}

export async function fetchAdminOrdersPage(
  from: string,
  to: string,
  page: number,
  opts?: { status?: string; mode?: string; q?: string; page_size?: number },
) {
  const extra: Record<string, string> = { page: String(page) };
  if (opts?.status) extra.status = opts.status;
  if (opts?.mode) extra.mode = opts.mode;
  if (opts?.q?.trim()) extra.q = opts.q.trim();
  if (opts?.page_size) extra.page_size = String(opts.page_size);
  return clientApiFetch<AdminOrdersPage>(
    `/admin/analytics/orders/?${adminQuery(from, to, extra)}`,
    { auth: true },
  );
}
