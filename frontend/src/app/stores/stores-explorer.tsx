"use client";

import type { Store } from "@/lib/types";

export function StoresExplorer({
  initialStores,
  siteName,
  googleListingUrl,
}: {
  initialStores: Store[];
  siteName: string;
  googleListingUrl?: string;
}) {
  return (
    <div className="py-8 space-y-6">
      <header>
        <h1 className="font-display text-4xl text-ink mb-2">Visit {siteName}</h1>
        <p className="text-stone-600">
          Visit us or order for delivery — we currently serve from this location.
        </p>
        {googleListingUrl ? (
          <p className="mt-3">
            <a
              href={googleListingUrl}
              className="text-sm font-semibold text-brand hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              Open our Google listing (reviews &amp; directions)
            </a>
          </p>
        ) : null}
      </header>
      <ul className="grid gap-4 md:grid-cols-2">
        {initialStores.map((s) => (
          <li
            key={s.id}
            className="rounded-2xl border border-stone-200 bg-white p-5 flex flex-col gap-2"
          >
            <div className="flex justify-between gap-2">
              <h2 className="font-semibold text-lg text-ink">{s.name}</h2>
              <span className="text-xs font-bold uppercase tracking-wide text-stone-500">
                {s.city}
              </span>
            </div>
            <p className="text-sm text-stone-600">{s.address}</p>
            <div className="flex flex-wrap gap-2 text-xs">
              {s.supports_delivery ? (
                <span className="rounded-full bg-green-50 text-green-800 px-2 py-1 font-semibold">
                  Delivery
                </span>
              ) : null}
              {s.supports_dine_in ? (
                <span className="rounded-full bg-amber-50 text-amber-900 px-2 py-1 font-semibold">
                  Dine-in / takeaway
                </span>
              ) : null}
            </div>
            {s.phone ? (
              <a
                href={`tel:${s.phone}`}
                className="text-sm font-semibold text-brand"
              >
                Call {s.phone}
              </a>
            ) : null}
            <a
              className="text-xs text-stone-500 mt-1"
              href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}
              target="_blank"
              rel="noreferrer"
            >
              Open in Google Maps
            </a>
            {googleListingUrl ? (
              <a
                className="text-xs text-stone-500 mt-1 block"
                href={googleListingUrl}
                target="_blank"
                rel="noreferrer"
              >
                Business profile on Google
              </a>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
