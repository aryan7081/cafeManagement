import { apiFetch } from "@/lib/config";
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

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <TopBar siteName={settings?.site_name ?? "Richie's Rich Pizza"} />
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 pb-28 sm:pb-12">
        {children}
      </main>
      <Footer
        siteName={settings?.site_name ?? "Richie's Rich Pizza"}
        disclaimer={settings?.disclaimer_images ?? ""}
        supportEmail={settings?.support_email ?? ""}
        supportPhone={settings?.support_phone ?? ""}
      />
      <BottomDock />
    </div>
  );
}
