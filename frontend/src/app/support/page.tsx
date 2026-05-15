import Link from "next/link";
import { apiFetch } from "@/lib/config";
import { SITE_SETTINGS_FALLBACK } from "@/lib/site-settings-fallback";
import type { SiteSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function SupportPage() {
  let s: SiteSettings = SITE_SETTINGS_FALLBACK;
  try {
    const raw = await apiFetch<SiteSettings>("/settings/", { revalidate: 300 });
    s = { ...SITE_SETTINGS_FALLBACK, ...raw };
  } catch {
    /* fallback */
  }

  return (
    <div className="max-w-2xl py-12 space-y-6">
      <h1 className="font-display text-4xl text-ink">FAQ&apos;s &amp; support</h1>
      <div className="space-y-4 text-sm text-stone-700 leading-relaxed">
        <p>
          Need help with an order, allergen information, or a refund?{" "}
          {s.site_name}&apos;s guest care team is available during our regular
          service hours.
        </p>
        {s.support_phone || s.support_email ? (
          <p>
            Reach us
            {s.support_phone ? (
              <>
                {" "}
                by phone at{" "}
                <a
                  href={`tel:${s.support_phone}`}
                  className="font-semibold text-brand"
                >
                  {s.support_phone}
                </a>
              </>
            ) : null}
            {s.support_phone && s.support_email ? " or" : null}
            {s.support_email ? (
              <>
                {" "}
                by email at{" "}
                <a
                  href={`mailto:${s.support_email}`}
                  className="font-semibold text-brand"
                >
                  {s.support_email}
                </a>
              </>
            ) : null}
            .
          </p>
        ) : null}
        {s.google_listing_url ? (
          <p>
            <a
              href={s.google_listing_url}
              className="font-semibold text-brand hover:underline"
              target="_blank"
              rel="noreferrer"
            >
              Google listing
            </a>{" "}
            — hours, directions, and reviews.
          </p>
        ) : null}
        <ul className="list-disc pl-5 space-y-2">
          <li>Check your email for the confirmation after checkout.</li>
          <li>For dine-in / takeaway, please bring your order number.</li>
          <li>Delivery times depend on how busy the kitchen is.</li>
        </ul>
        <p>
          Replace this page with your final policies, SLA, and escalation path
          once they are reviewed — this layout is a starting point.
        </p>
        <p>
          <Link href="/stores" className="font-semibold text-brand">
            Visit us — hours &amp; address
          </Link>
        </p>
      </div>
    </div>
  );
}
