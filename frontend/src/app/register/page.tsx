"use client";

import { notifyAuthChanged } from "@/lib/auth-events";
import {
  loginRequest,
  registerRequest,
  writeTokens,
} from "@/lib/client-api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function readNextPath(): string {
  if (typeof window === "undefined") return "/account";
  const q = new URLSearchParams(window.location.search).get("next");
  if (q && q.startsWith("/") && !q.startsWith("//")) return q;
  return "/account";
}

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nextPath, setNextPath] = useState("/account");

  useEffect(() => {
    setNextPath(readNextPath());
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== password2) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      await registerRequest({ email, password, full_name: fullName });
      const tokens = await loginRequest(email, password);
      writeTokens(tokens);
      notifyAuthChanged();
      router.push(nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto py-14 space-y-6">
      <div>
        <h1 className="font-display text-4xl text-ink mb-2">Create account</h1>
        <p className="text-stone-600 text-sm">
          Full name, email, and a secure password. You&apos;ll use your email to
          sign in.
        </p>
      </div>
      <form
        onSubmit={onSubmit}
        className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6"
      >
        <label className="block text-sm font-semibold text-ink">
          Full name
          <input
            type="text"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            autoComplete="name"
            placeholder="e.g. Priya Patel"
            required
          />
        </label>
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
            autoComplete="new-password"
            minLength={8}
            required
          />
          <span className="text-xs font-normal text-stone-500 mt-0.5 block">
            At least 8 characters
          </span>
        </label>
        <label className="block text-sm font-semibold text-ink">
          Confirm password
          <input
            type="password"
            className="mt-1 w-full rounded-xl border border-stone-200 px-3 py-2 text-sm"
            value={password2}
            onChange={(e) => setPassword2(e.target.value)}
            autoComplete="new-password"
            minLength={8}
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
          {busy ? "Creating account…" : "Create account"}
        </button>
      </form>
      <p className="text-sm text-stone-600 text-center">
        Already have an account?{" "}
        <Link
          href={
            nextPath !== "/account"
              ? `/login?next=${encodeURIComponent(nextPath)}`
              : "/login"
          }
          className="text-brand font-semibold"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
