"use client";

import { notifyAuthChanged } from "@/lib/auth-events";
import { loginRequest, writeTokens } from "@/lib/client-api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function readNextPath(): string {
  if (typeof window === "undefined") return "/account";
  const q = new URLSearchParams(window.location.search).get("next");
  if (q && q.startsWith("/") && !q.startsWith("//")) return q;
  return "/account";
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nextPath, setNextPath] = useState("/account");

  useEffect(() => {
    setNextPath(readNextPath());
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const tokens = await loginRequest(email, password);
      writeTokens(tokens);
      notifyAuthChanged();
      router.push(nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto py-14 space-y-6">
      <div>
        <h1 className="font-display text-4xl text-ink mb-2">Sign in</h1>
        <p className="text-stone-600 text-sm">
          Use the email and password you registered with. You need an account to
          place an order.
        </p>
      </div>
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6"
      >
        <label className="block text-sm font-semibold text-ink">
          Email
          <input
            type="email"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            inputMode="email"
            required
          />
        </label>
        <label className="block text-sm font-semibold text-ink">
          Password
          <input
            type="password"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {error ? (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-brand text-white py-2.5 font-semibold hover:bg-brand-dark disabled:opacity-50"
        >
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
      <p className="text-sm text-stone-600 text-center">
        New here?{" "}
        <Link
          href={
            nextPath !== "/account"
              ? `/register?next=${encodeURIComponent(nextPath)}`
              : "/register"
          }
          className="text-brand font-semibold"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
