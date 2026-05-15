import { apiFetch } from "@/lib/config";
import { SITE_SETTINGS_FALLBACK } from "@/lib/site-settings-fallback";
import type { SiteSettings } from "@/lib/types";
import { Footer } from "@/components/footer";
import { TopBar } from "@/components/top-bar";
import { BottomDock } from "@/components/bottom-dock";

export async function SiteChrome({ children }: { children: React.ReactNode }) {
  let settings: SiteSettings | null = null;
  try {
    settings = await apiFetch<SiteSettings>("/settings/", { revalidate: 300 });
  } catch {
    settings = null;
  }
  const s = { ...SITE_SETTINGS_FALLBACK, ...(settings ?? {}) };

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <TopBar siteName={s.site_name} />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 pb-28 sm:pb-12">
        {children}
      </main>
      <Footer
        siteName={s.site_name}
        disclaimer={s.disclaimer_images}
        supportEmail={s.support_email}
        supportPhone={s.support_phone}
        googleListingUrl={s.google_listing_url}
      />
      <BottomDock />
    </div>
  );
}
