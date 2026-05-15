import { apiFetch } from "@/lib/config";
import { SITE_SETTINGS_FALLBACK } from "@/lib/site-settings-fallback";
import type { SiteSettings, Store } from "@/lib/types";
import { StoresExplorer } from "./stores-explorer";

export const dynamic = "force-dynamic";

export const metadata = { title: "Stores" };

export default async function StoresPage() {
  let settings: SiteSettings = SITE_SETTINGS_FALLBACK;
  try {
    const raw = await apiFetch<SiteSettings>("/settings/", { revalidate: 120 });
    settings = { ...SITE_SETTINGS_FALLBACK, ...raw };
  } catch {
    /* use fallback */
  }
  const stores = await apiFetch<Store[]>("/stores/", { revalidate: 120 });
  return (
    <StoresExplorer
      initialStores={stores}
      siteName={settings.site_name}
      googleListingUrl={settings.google_listing_url}
    />
  );
}
