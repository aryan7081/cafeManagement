"use client";

import { notifyAuthChanged } from "@/lib/auth-events";
import { googleAuthRequest, writeTokens } from "@/lib/client-api";
import {
  getGoogleClientId,
  loadGoogleIdentityScript,
} from "@/lib/google-sign-in";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

function readNextPath(): string {
  if (typeof window === "undefined") return "/account";
  const q = new URLSearchParams(window.location.search).get("next");
  if (q && q.startsWith("/") && !q.startsWith("//")) return q;
  return "/account";
}

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nextPath, setNextPath] = useState("/account");
  const [scriptError, setScriptError] = useState(false);
  const btnMountRef = useRef<HTMLDivElement>(null);
  const finishOnce = useRef(false);
  const clientId = getGoogleClientId();

  const finishSignIn = useCallback(
    async (credential: string) => {
      if (finishOnce.current) return;
      finishOnce.current = true;
      setBusy(true);
      setError(null);
      try {
        const tokens = await googleAuthRequest(credential);
        writeTokens(tokens);
        notifyAuthChanged();
        router.push(nextPath);
      } catch (err) {
        finishOnce.current = false;
        setError(
          err instanceof Error ? err.message : "Sign-in failed. Try again.",
        );
      } finally {
        setBusy(false);
      }
    },
    [nextPath, router],
  );

  useEffect(() => {
    setNextPath(readNextPath());
  }, []);

  useEffect(() => {
    if (!clientId || !btnMountRef.current) return;

    const el = btnMountRef.current;
    let cancelled = false;

    (async () => {
      try {
        await loadGoogleIdentityScript();
        if (cancelled || !window.google?.accounts?.id) return;

        window.google.accounts.id.initialize({
          client_id: clientId,
          callback: (resp) => {
            if (!resp.credential) {
              setError("Google did not return a sign-in token. Try again.");
              return;
            }
            void finishSignIn(resp.credential);
          },
          auto_select: false,
          cancel_on_tap_outside: true,
        });

        el.replaceChildren();
        window.google.accounts.id.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          width: Math.min(
            340,
            typeof window !== "undefined" ? window.innerWidth - 48 : 320,
          ),
        });

        window.google.accounts.id.prompt();
      } catch {
        if (!cancelled) setScriptError(true);
      }
    })();

    return () => {
      cancelled = true;
      el.replaceChildren();
      window.google?.accounts?.id?.cancel?.();
    };
  }, [clientId, finishSignIn]);

  return (
    <div className="max-w-md mx-auto py-14 space-y-6">
      <div>
        <h1 className="font-display text-4xl text-ink mb-2">Sign in</h1>
        <p className="text-stone-600 text-sm">
          Use your Google account. You need to sign in to place an order and
          manage past orders.
        </p>
      </div>

      {!clientId ? (
        <div
          className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          role="status"
        >
          Google Sign-In is not configured. Set{" "}
          <code className="text-xs">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> and
          matching backend{" "}
          <code className="text-xs">GOOGLE_OAUTH_CLIENT_ID</code>, then restart
          the dev servers.
        </div>
      ) : null}

      {scriptError && clientId ? (
        <p className="text-sm text-red-600" role="alert">
          Could not load Google Sign-In (blocked script or offline). Check your
          network, disable extensions that block Google, and try again.
        </p>
      ) : null}

      <div
        className={`rounded-2xl border border-stone-200 bg-white p-6 space-y-4 ${busy ? "opacity-60 pointer-events-none" : ""}`}
      >
        {clientId ? (
          <>
            <div ref={btnMountRef} className="flex justify-center min-h-[44px]" />
            <p className="text-xs text-stone-500 text-center">
              By continuing you agree that we receive your Google account email
              and name to create or match your cafe account.
            </p>
          </>
        ) : null}
        {error ? (
          <p className="text-sm text-red-600 text-center" role="alert">
            {error}
          </p>
        ) : null}
        {busy ? (
          <p className="text-sm text-stone-600 text-center">Signing you in…</p>
        ) : null}
      </div>

      <p className="text-sm text-stone-600 text-center">
        <Link href="/" className="text-brand font-semibold">
          Back to home
        </Link>
      </p>
    </div>
  );
}
