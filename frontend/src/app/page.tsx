import Link from "next/link";
import { apiFetch } from "@/lib/config";
import type { Category, SiteSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

const shortcuts = [
  { href: "/stores", title: "Our cafe", subtitle: "Hours, address & directions" },
  { href: "/deals", title: "Deals", subtitle: "Bundles priced for sharing" },
  { href: "/menu", title: "Order food", subtitle: "Browse the full menu" },
  { href: "/account", title: "Account", subtitle: "Rewards & saved details" },
];

const FALLBACK_SETTINGS: SiteSettings = {
  site_name: "Richie's Rich Pizza",
  tagline: "Pizza, pasta & more — delivery and takeaway.",
  support_email: "",
  support_phone: "",
  hero_delivery_days: "Order online",
  disclaimer_images: "",
};

async function safeApiFetch<T>(
  path: string,
  revalidate: number,
): Promise<T | null> {
  try {
    return await apiFetch<T>(path, { revalidate });
  } catch {
    return null;
  }
}

async function load() {
  const [settingsRaw, categoriesRaw] = await Promise.all([
    safeApiFetch<SiteSettings>("/settings/", 120),
    safeApiFetch<Category[]>("/categories/", 60),
  ]);
  return {
    settings: settingsRaw ?? FALLBACK_SETTINGS,
    categories: categoriesRaw ?? [],
    dataPartial: !settingsRaw || !categoriesRaw,
  };
}

export default async function HomePage() {
  const { settings, categories, dataPartial } = await load();

  return (
    <div className="space-y-10 py-8">
      {dataPartial ? (
        <p
          className="rounded-xl border border-amber-200/80 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          role="status"
        >
          Some content could not be refreshed (connection or API). You can still
          use the links below — open{" "}
          <Link href="/menu" className="font-semibold underline">
            Menu
          </Link>{" "}
          for the full list.
        </p>
      ) : null}

      <section className="rounded-3xl overflow-hidden bg-gradient-to-br from-brand via-brand-dark to-stone-900 text-white shadow-soft">
        <div className="grid md:grid-cols-2 gap-6 p-8 md:p-12 items-center">
          <div>
            <p className="uppercase tracking-[0.2em] text-xs text-brand-yellow/90 mb-3">
              {settings.hero_delivery_days || "Order online"}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl leading-tight mb-4">
              {settings.site_name}
            </h1>
            <p className="text-lg text-orange-100 max-w-md">
              {settings.tagline}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/menu"
                className="inline-flex items-center rounded-full bg-white text-brand-dark px-5 py-2.5 font-semibold shadow-sm hover:bg-brand-yellow transition"
              >
                Start order
              </Link>
              <Link
                href="/deals"
                className="inline-flex items-center rounded-full border border-white/30 px-5 py-2.5 font-semibold hover:bg-white/10 transition"
              >
                View deals
              </Link>
            </div>
          </div>
          <div className="relative min-h-[220px] md:min-h-[320px]">
            <img
              src="https://images.unsplash.com/photo-1550547660-d9450f859349?w=1200&q=80"
              alt=""
              className="absolute inset-0 h-full w-full object-cover rounded-2xl opacity-90"
              loading="eager"
              decoding="async"
              referrerPolicy="no-referrer"
            />
          </div>
        </div>
      </section>

      <section>
        <h2 className="font-display text-3xl text-ink mb-4">Quick picks</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {shortcuts.map((s) => (
            <Link
              key={s.href}
              href={s.href}
              className="rounded-2xl border border-stone-200 bg-white p-5 hover:border-brand/40 hover:shadow-soft transition flex flex-col gap-1"
            >
              <span className="font-semibold text-lg text-ink">{s.title}</span>
              <span className="text-sm text-stone-600">{s.subtitle}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="slider-hide flex gap-4 overflow-x-auto pb-2">
        {categories.length === 0 ? (
          <p className="text-sm text-stone-600 py-2">
            Category highlights unavailable.{" "}
            <Link href="/menu" className="text-brand font-semibold">
              Browse the menu
            </Link>{" "}
            for everything we serve.
          </p>
        ) : (
          categories.slice(0, 6).map((cat) => (
            <Link
              key={cat.id}
              href={`/menu#${cat.slug}`}
              className="min-w-[220px] rounded-2xl bg-white border border-stone-200 overflow-hidden hover:shadow-soft transition"
            >
              <div className="relative h-28 w-full bg-stone-100">
                {cat.image ? (
                  <img
                    src={cat.image}
                    alt=""
                    className="absolute inset-0 h-full w-full object-cover"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="h-full bg-stone-100" />
                )}
              </div>
              <div className="p-3">
                <p className="font-semibold text-ink">{cat.name}</p>
                <p className="text-xs text-stone-500">
                  {cat.items.length} items
                </p>
              </div>
            </Link>
          ))
        )}
      </section>
    </div>
  );
}
