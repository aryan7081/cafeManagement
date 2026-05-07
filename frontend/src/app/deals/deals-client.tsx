"use client";

import type { Deal } from "@/lib/types";
import { AddToCartButton } from "@/components/add-to-cart-button";
import { useAppStore } from "@/providers/app-store";

export function DealsClient({ deals }: { deals: Deal[] }) {
  const { addToCart } = useAppStore();

  return (
    <div className="py-8 space-y-8">
      <header>
        <h1 className="font-display text-4xl text-ink mb-2">Deals</h1>
        <p className="text-stone-600">
          Bundles built for sharing. Add the whole deal to your cart in one tap.
        </p>
      </header>

      <div className="grid lg:grid-cols-2 gap-6">
        {deals.map((deal) => (
          <article
            key={deal.id}
            className="rounded-3xl border border-stone-200 bg-white overflow-hidden shadow-sm flex flex-col md:flex-row"
          >
            <div className="relative min-h-[12rem] w-full md:w-2/5 bg-stone-100">
              {deal.image ? (
                <img
                  src={deal.image}
                  alt=""
                  className="absolute inset-0 h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              ) : null}
            </div>
            <div className="flex-1 p-6 flex flex-col gap-3">
              <div>
                <h2 className="font-display text-3xl text-ink">{deal.title}</h2>
                <p className="text-sm text-stone-600 mt-2">{deal.description}</p>
              </div>
              <ul className="text-sm text-stone-700 space-y-1">
                {deal.items.map((it) => (
                  <li key={it.id}>
                    • {it.name}{" "}
                    <span className="text-stone-400">(₹{it.price_inr})</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto flex items-end justify-between gap-4 pt-4">
                <div>
                  {deal.was_price_inr ? (
                    <p className="text-sm text-stone-400 line-through">
                      ₹{deal.was_price_inr}
                    </p>
                  ) : null}
                  <p className="font-display text-3xl text-brand">
                    ₹{deal.price_inr}
                  </p>
                  <p className="text-xs text-stone-500">
                    Adds each item at its regular menu price. Bundle visuals are
                    for illustration.
                  </p>
                </div>
                <AddToCartButton
                  className="min-w-[12.5rem] shrink-0 px-5 py-2.5 text-base"
                  idleLabel="Add items to cart"
                  loadingLabel="Adding…"
                  addedLabel="Added to cart"
                  onAdd={() => {
                    deal.items.forEach((it) => {
                      if (it.is_available) {
                        addToCart({
                          menuItemId: it.id,
                          name: it.name,
                          pricePaise: it.price_paise,
                          image: it.image,
                        });
                      }
                    });
                  }}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
