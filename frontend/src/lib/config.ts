const trimSlash = (s: string) => s.replace(/\/+$/, "");

export function getPublicApiBase(): string {
  const fromEnv = process.env.NEXT_PUBLIC_API_URL;
  if (fromEnv) return trimSlash(fromEnv);
  return "http://127.0.0.1:8000/api";
}

/** Base URL for server-side fetches (Docker: set API_URL=http://backend:8000/api). */
export function getServerApiBase(): string {
  const internal = process.env.API_URL;
  if (internal) return trimSlash(internal);
  return getPublicApiBase();
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { revalidate?: number },
): Promise<T> {
  const url = `${getServerApiBase()}${path.startsWith("/") ? path : `/${path}`}`;
  const { revalidate, ...rest } = init ?? {};
  const res = await fetch(url, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(rest.headers as Record<string, string>),
    },
    next: revalidate !== undefined ? { revalidate } : { revalidate: 60 },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}
