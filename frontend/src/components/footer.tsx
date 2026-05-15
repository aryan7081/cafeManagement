import Link from "next/link";

export function Footer({
  siteName,
  disclaimer,
  supportEmail,
  supportPhone,
  googleListingUrl,
}: {
  siteName: string;
  disclaimer: string;
  supportEmail: string;
  supportPhone: string;
  googleListingUrl?: string;
}) {
  return (
    <footer className="border-t border-stone-200 bg-stone-50">
      <div className="max-w-6xl mx-auto px-4 py-10 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 text-sm">
        <div>
          <p className="font-display text-xl text-ink mb-3">{siteName}</p>
          <p className="text-stone-600 leading-relaxed">{disclaimer}</p>
        </div>
        <div>
          <p className="font-semibold text-ink mb-3">{siteName} info</p>
          <ul className="space-y-2 text-stone-600">
            <li>
              <Link href="/menu" className="hover:text-brand">
                Full menu
              </Link>
            </li>
            <li>
              <Link href="/deals" className="hover:text-brand">
                Deals
              </Link>
            </li>
            <li>
              <Link href="/stores" className="hover:text-brand">
                Visit us
              </Link>
            </li>
            {googleListingUrl ? (
              <li>
                <a
                  href={googleListingUrl}
                  className="hover:text-brand"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google listing
                </a>
              </li>
            ) : null}
          </ul>
        </div>
        <div>
          <p className="font-semibold text-ink mb-3">Contact</p>
          <ul className="space-y-2 text-stone-600">
            <li>Customer care {supportPhone && `— ${supportPhone}`}</li>
            {supportEmail ? (
              <li>
                <a
                  href={`mailto:${supportEmail}`}
                  className="hover:text-brand"
                >
                  {supportEmail}
                </a>
              </li>
            ) : null}
            <li>
              <Link href="/support" className="hover:text-brand">
                FAQ&apos;s &amp; support
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="font-semibold text-ink mb-3">Legal</p>
          <ul className="space-y-2 text-stone-600">
            <li>
              <Link href="/legal/terms" className="hover:text-brand">
                Terms &amp; conditions
              </Link>
            </li>
            <li>
              <Link href="/legal/privacy" className="hover:text-brand">
                Privacy policy
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-stone-200 py-4 text-center text-xs text-stone-500">
        © {new Date().getFullYear()} {siteName}. All rights reserved.
      </div>
    </footer>
  );
}
