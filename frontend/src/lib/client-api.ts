import type {
  AuthTokens,
  CartLine,
  Order,
  OrderMode,
  PlaceOrderResponse,
  PaymentMethod,
  SavedAddress,
} from "@/lib/types";
import { getPublicApiBase } from "@/lib/config";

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

export type AccountProfile = {
  email: string;
  full_name: string;
  first_name: string;
  last_name: string;
  loyalty_points: number;
  phone: string;
};

export async function loginRequest(email: string, password: string) {
  return clientApiFetch<AuthTokens>("/auth/token/", {
    method: "POST",
    json: { email: email.trim().toLowerCase(), password },
  });
}

export async function registerRequest(payload: {
  email: string;
  password: string;
  full_name: string;
}) {
  return clientApiFetch<{
    id: number;
    email: string;
    first_name: string;
    last_name: string;
    full_name: string;
  }>("/auth/register/", {
    method: "POST",
    json: {
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      full_name: payload.full_name.trim(),
    },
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
