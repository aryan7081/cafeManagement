"use client";

import type { Category, MenuItem } from "@/lib/types";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { MenuItemImage } from "@/components/menu-item-image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
} from "react";

/** Burger King–style active lane (dark brown block + white type). */
const LANE_ACTIVE = "bg-[#3d2318] text-white shadow-md ring-2 ring-brand/40";
const LANE_IDLE =
  "bg-white text-[#3d2318] border border-stone-200/90 shadow-sm hover:border-stone-300 active:scale-[0.97]";

function VegBadge({ veg }: { veg: boolean }) {
  return (
    <span
      className={`inline-flex items-center justify-center w-4 h-4 border-2 text-[8px] font-bold ${
        veg
          ? "border-green-600 text-green-700"
          : "border-red-600 text-red-700"
      }`}
      title={veg ? "Vegetarian" : "Contains meat / egg"}
    >
      {veg ? "▢" : "▲"}
    </span>
  );
}

function cx(...parts: (string | false | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}
const ACTIVATION_LINE_PX = 172;

/**
 * Canonical TOC rule: last section whose top (document coords) is at or above the
 * “reading line”. Matches browser scroll-containers + long previous categories.
 */
function pickActiveSlugFromLayout(sectionEls: HTMLElement[]): string | null {
  if (!sectionEls.length) return null;
  const yLine = window.scrollY + ACTIVATION_LINE_PX;
  let chosen: HTMLElement | null = null;
  for (const el of sectionEls) {
    const docTop = el.getBoundingClientRect().top + window.scrollY;
    if (docTop <= yLine + 0.5) {
      chosen = el;
    }
  }
  return (chosen ?? sectionEls[0]).id;
}

function useCategoryScrollSync(
  slugs: string[],
  setActiveSlug: (s: string) => void,
  ignoreSpyUntilRef: MutableRefObject<number>,
) {
  useEffect(() => {
    if (!slugs.length) return;

    const getSections = () =>
      slugs
        .map((s) => document.getElementById(s))
        .filter((n): n is HTMLElement => n !== null);

    const run = () => {
      if (typeof window === "undefined") return;
      if (Date.now() < ignoreSpyUntilRef.current) return;
      const els = getSections();
      if (!els.length) return;
      const next = pickActiveSlugFromLayout(els);
      if (next) setActiveSlug(next);
    };

    let scheduled = false;
    const schedule = () => {
      if (scheduled) return;
      scheduled = true;
      requestAnimationFrame(() => {
        scheduled = false;
        run();
      });
    };

    const els = getSections();
    const io = new IntersectionObserver(schedule, {
      root: null,
      rootMargin: "-10% 0px -40% 0px",
      threshold: [0, 0.02, 0.06, 0.12, 0.25, 0.45, 0.65, 1],
    });
    els.forEach((el) => io.observe(el));

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    queueMicrotask(run);

    return () => {
      io.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [slugs, setActiveSlug, ignoreSpyUntilRef]);
}

function CategoryLane({
  categories,
  activeSlug,
  goToCategory,
}: {
  categories: Category[];
  activeSlug: string;
  goToCategory: (slug: string) => void;
}) {
  if (!categories.length) return null;

  return (
    <nav
      aria-label="Menu categories"
      className={cx(
        "w-[32%] max-w-[7.75rem] sm:max-w-[10.5rem] md:max-w-[11.5rem] shrink-0",
        "sticky top-28 self-start max-h-[calc(100dvh-8rem)] overflow-y-auto overflow-x-hidden",
        "touch-pan-y slider-hide pt-1 pb-4 pr-1.5 pl-2 sm:pl-3 sm:pr-2",
        "rounded-2xl sm:rounded-3xl border border-stone-200/80 bg-stone-100/70 sm:bg-stone-50/90",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]",
      )}
    >
      <p className="sr-only">Choose a category to jump to that section</p>
      <ul className="flex flex-col gap-2 sm:gap-2.5">
        {categories.map((cat) => {
          const active = activeSlug === cat.slug;
          return (
            <li key={cat.id}>
              <button
                type="button"
                onClick={() => goToCategory(cat.slug)}
                aria-current={active ? "true" : undefined}
                className={cx(
                  "w-full rounded-xl p-1.5 sm:p-2 text-center transition outline-none",
                  "focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2",
                  active ? LANE_ACTIVE : LANE_IDLE,
                )}
              >
                <div
                  className={cx(
                    "relative mx-auto mb-1.5 aspect-square w-full max-w-[4.5rem] overflow-hidden rounded-lg sm:max-w-none",
                    active
                      ? "ring-2 ring-white/35"
                      : "bg-stone-100 ring-1 ring-stone-200/80",
                  )}
                >
                  {cat.image ? (
                    <img
                      src={cat.image}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div
                      className={cx(
                        "flex h-full w-full items-center justify-center text-[10px] font-bold",
                        active ? "text-white/70" : "text-stone-400",
                      )}
                      aria-hidden
                    >
                      {cat.name.slice(0, 1)}
                    </div>
                  )}
                </div>
                <span
                  className={cx(
                    "block hyphens-auto text-balance font-bold uppercase leading-tight tracking-tight",
                    "text-[8px] sm:text-[10px] md:text-xs",
                    active ? "text-white" : "text-[#3d2318]",
                  )}
                >
                  {cat.name}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function MenuClient({ categories }: { categories: Category[] }) {
  const navCategories = useMemo(
    () => categories.filter((c) => c.items.length > 0),
    [categories],
  );
  const slugs = useMemo(
    () => navCategories.map((c) => c.slug),
    [navCategories],
  );
  const [activeSlug, setActiveSlug] = useState("");
  const ignoreSpyUntilRef = useRef(0);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash && slugs.includes(hash)) {
      ignoreSpyUntilRef.current = Date.now() + 720;
      setActiveSlug(hash);
      requestAnimationFrame(() => {
        document.getElementById(hash)?.scrollIntoView({
          behavior: "auto",
          block: "start",
        });
      });
      return;
    }
    setActiveSlug((prev) =>
      prev && slugs.includes(prev) ? prev : slugs[0] ?? "",
    );
  }, [slugs]);

  useCategoryScrollSync(slugs, setActiveSlug, ignoreSpyUntilRef);

  const goToCategory = useCallback(
    (slug: string) => {
      const el = document.getElementById(slug);
      if (!el) return;
      ignoreSpyUntilRef.current = Date.now() + 900;
      setActiveSlug(slug);
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", `#${slug}`);
    },
    [setActiveSlug],
  );

  const sections = categories.map((cat) => (
    <section
      key={cat.id}
      id={cat.slug}
      className="scroll-mt-32"
      aria-labelledby={`heading-${cat.slug}`}
    >
      <div className="mb-3 flex items-end justify-between gap-2 border-b border-stone-200/80 pb-2 sm:mb-4">
        <h2
          id={`heading-${cat.slug}`}
          className="font-display text-xl text-ink sm:text-2xl md:text-3xl leading-tight"
        >
          {cat.name}
        </h2>
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-wide text-stone-400 tabular-nums sm:text-xs">
          {cat.items.length}{" "}
          {cat.items.length === 1 ? "item" : "items"}
        </span>
      </div>
      {cat.items.length === 0 ? (
        <p className="py-4 text-sm text-stone-500">
          Nothing here yet — check back soon.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 md:gap-4">
          {cat.items.map((item: MenuItem) => (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:border-stone-300/90 hover:shadow-soft"
            >
              <MenuItemImage src={item.image} alt={item.name} />
              <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <VegBadge veg={item.is_vegetarian} />
                      <h3 className="font-semibold leading-snug text-ink">
                        {item.name}
                      </h3>
                    </div>
                    {item.description ? (
                      <p className="mt-1 line-clamp-2 text-xs text-stone-600 sm:line-clamp-3 sm:text-sm">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="mt-auto flex items-center justify-between pt-1 sm:pt-2">
                  <p className="font-display text-lg text-brand sm:text-xl">
                    ₹{item.price_inr}
                  </p>
                  <AddToCartButton
                    menuItemId={item.id}
                    name={item.name}
                    pricePaise={item.price_paise}
                    image={item.image}
                    disabled={!item.is_available}
                  />
                </div>
                {!item.is_available ? (
                  <p className="text-xs font-medium text-amber-800">
                    Temporarily unavailable
                  </p>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  ));

  return (
    <div className="py-4 sm:py-6 lg:py-8">
      <header className="mb-4 max-w-2xl px-1 sm:px-0 sm:mb-6">
        <h1 className="font-display text-3xl sm:text-4xl text-ink mb-1 sm:mb-2">
          Our menu
        </h1>
        <p className="text-stone-600 text-xs sm:text-sm leading-relaxed sm:hidden">
          Tap a category on the left to jump.
        </p>
        <p className="text-stone-600 text-xs sm:text-sm leading-relaxed hidden sm:block">
          Use the lane on the left like in-store — pick a category, then add
          items to your cart.
        </p>
      </header>

      {navCategories.length > 0 ? (
        <div
          className={cx(
            "flex flex-row items-start gap-2 sm:gap-4 md:gap-6",
            "-mx-4 px-2 sm:mx-0 sm:px-0",
          )}
        >
          <CategoryLane
            categories={navCategories}
            activeSlug={activeSlug}
            goToCategory={goToCategory}
          />
          <div className="min-h-[200px] min-w-0 flex-1 space-y-10 sm:space-y-12 pr-2 sm:pr-0">
            {sections}
          </div>
        </div>
      ) : (
        <div className="space-y-10 sm:space-y-12">{sections}</div>
      )}
    </div>
  );
}
