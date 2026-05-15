import type { SiteSettings } from "./types";

/** Used when /settings/ is unreachable (offline, SSR without API). Matches demo seed. */
export const SITE_SETTINGS_FALLBACK: SiteSettings = {
  site_name: "Miorha Cafe",
  tagline:
    "Coffee, warm plates & pizza favourites — order 7 days a week in Najafgarh.",
  support_email: "orders@miorhacafe.example",
  support_phone: "+91 11 0000 0000",
  hero_delivery_days: "Open 11 AM – midnight · Order 7 days a week",
  disclaimer_images:
    "Disclaimer: Images are illustrative. Prices and availability may change — confirm at checkout or in store.",
  google_listing_url: "https://share.google/ylNvCM8agwHEFgN02",
};
