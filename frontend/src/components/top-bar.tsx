"use client";

import Link from "next/link";
import { useAppStore } from "@/providers/app-store";
import { fetchProfile, readTokens } from "@/lib/client-api";
import { AUTH_EVENT } from "@/lib/auth-events";
import { useEffect, useState } from "react";

export function TopBar({ siteName }: { siteName: string }) {
  const { orderMode, setOrderMode, cartCount } = useAppStore();
  const [loggedIn, setLoggedIn] = useState(false);
  const [staff, setStaff] = useState(false);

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

  useEffect(() => {
    if (!loggedIn) {
      setStaff(false);
      return;
    }
    let cancelled = false;
    void fetchProfile()
      .then((p) => {
        if (!cancelled)
          setStaff(Boolean(p.is_staff || p.is_superuser));
      })
      .catch(() => {
        if (!cancelled) setStaff(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-paper/90 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center gap-3">
        <Link
          href="/"
          className="font-display text-2xl sm:text-3xl tracking-wide text-brand shrink-0"
        >
          {siteName}
        </Link>
        <div className="hidden sm:flex items-center rounded-full bg-stone-100 p-0.5 text-xs font-semibold">
          <button
            type="button"
            className={`px-3 py-1.5 rounded-full transition ${
              orderMode === "delivery"
                ? "bg-white shadow-sm text-ink"
                : "text-stone-500"
            }`}
            onClick={() => setOrderMode("delivery")}
          >
            Delivery
          </button>
          <button
            type="button"
            className={`px-3 py-1.5 rounded-full transition ${
              orderMode === "dine_in"
                ? "bg-white shadow-sm text-ink"
                : "text-stone-500"
            }`}
            onClick={() => setOrderMode("dine_in")}
          >
            Dine-in / takeaway
          </button>
        </div>
        <div className="flex-1" />
        <nav className="flex items-center gap-2 sm:gap-4 text-sm font-medium">
          <Link
            href="/stores"
            className="hidden md:inline text-stone-600 hover:text-brand"
          >
            Stores
          </Link>
          <Link
            href="/deals"
            className="hidden md:inline text-stone-600 hover:text-brand"
          >
            Deals
          </Link>
          {staff ? (
            <Link
              href="/admin/analytics"
              className="hidden md:inline text-violet-700 hover:text-violet-900 font-semibold"
            >
              Analytics
            </Link>
          ) : null}
          <Link
            href={loggedIn ? "/account" : "/login"}
            className="text-stone-600 hover:text-brand"
          >
            {loggedIn ? "Account" : "Login"}
          </Link>
          <Link
            href="/cart"
            className="relative inline-flex items-center justify-center rounded-full bg-brand px-3 py-1.5 text-white shadow-sm hover:bg-brand-dark transition"
          >
            Cart
            {cartCount > 0 ? (
              <span className="absolute -top-1 -right-1 min-w-[1.15rem] h-[1.15rem] text-[10px] flex items-center justify-center rounded-full bg-brand-yellow text-ink font-bold">
                {cartCount > 9 ? "9+" : cartCount}
              </span>
            ) : null}
          </Link>
        </nav>
      </div>
      <div className="sm:hidden px-4 pb-3">
        <div className="flex rounded-full bg-stone-100 p-0.5 text-xs font-semibold">
          <button
            type="button"
            className={`flex-1 py-2 rounded-full transition ${
              orderMode === "delivery"
                ? "bg-white shadow-sm text-ink"
                : "text-stone-500"
            }`}
            onClick={() => setOrderMode("delivery")}
          >
            Delivery
          </button>
          <button
            type="button"
            className={`flex-1 py-2 rounded-full transition ${
              orderMode === "dine_in"
                ? "bg-white shadow-sm text-ink"
                : "text-stone-500"
            }`}
            onClick={() => setOrderMode("dine_in")}
          >
            Dine-in / takeaway
          </button>
        </div>
      </div>
    </header>
  );
}
