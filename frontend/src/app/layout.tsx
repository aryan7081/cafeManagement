import type { SiteSettings } from "@/lib/types";
import { apiFetch } from "@/lib/config";
import { SITE_SETTINGS_FALLBACK } from "@/lib/site-settings-fallback";
import type { Metadata } from "next";
import { Inter, Bebas_Neue } from "next/font/google";
import "./globals.css";
import { AppStoreProvider } from "@/providers/app-store";
import { SiteChrome } from "@/components/site-chrome";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const display = Bebas_Neue({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-display",
});

export async function generateMetadata(): Promise<Metadata> {
  try {
    const raw = await apiFetch<SiteSettings>("/settings/", {
      revalidate: 300,
    });
    const settings = { ...SITE_SETTINGS_FALLBACK, ...raw };
    return {
      title: {
        default: `${settings.site_name} | Order online`,
        template: `%s | ${settings.site_name}`,
      },
      description: settings.tagline || "Order food for delivery or takeaway.",
    };
  } catch {
    return {
      title: `${SITE_SETTINGS_FALLBACK.site_name} | Order online`,
      description:
        SITE_SETTINGS_FALLBACK.tagline ||
        "Order food for delivery or takeaway.",
    };
  }
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body
        className={`${inter.variable} ${display.variable} ${inter.className} antialiased`}
      >
        <AppStoreProvider>
          <SiteChrome>{children}</SiteChrome>
        </AppStoreProvider>
      </body>
    </html>
  );
}
