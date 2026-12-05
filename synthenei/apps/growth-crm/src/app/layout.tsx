import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { Outfit } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import { cookies } from "next/headers";
import { WS_COOKIE } from "@/lib/auth/session";
import { tenantOf } from "@/lib/tenancy";
import { getLocale } from "@/i18n/server";
import { platformProduct } from "@/lib/brand/platform";
import { intlTag } from "@/i18n/config";
import { notoSansTamil } from "@/i18n/fonts";
import { HydrationMarker } from "@/components/shell/hydration-marker";
import { THEME_COOKIE, THEME_COLOR, resolveTheme, themeAttr } from "@/lib/theme";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = tenantOf((await cookies()).get(WS_COOKIE)?.value ?? "");
  // Public pages: the tenant brand wins, the platform product (config) is only the fallback. No customer or vendor name in code.
  const product = t?.product ?? platformProduct() ?? "Growth CRM";
  return { title: { default: product, template: `%s · ${product}` }, description: t ? `${product} for ${t.name}.` : "Sales and marketing CRM." };
}
export async function generateViewport(): Promise<Viewport> {
  const theme = resolveTheme((await cookies()).get(THEME_COOKIE)?.value);
  return { themeColor: THEME_COLOR[theme], width: "device-width", initialScale: 1 };
}

// Tamil only: Noto Sans Tamil, 13px floor, line-height +10%, and wrapping of long words so 390px never overflows.
const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const TAMIL_CSS = `html[lang="ta-IN"] body{font-family:var(--font-tamil),var(--font-geist-sans),system-ui,sans-serif;font-size:max(13px,1em);line-height:1.65;overflow-wrap:anywhere}`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const tenant = tenantOf((await cookies()).get(WS_COOKIE)?.value ?? "");
  // No client i18n provider here: public pages (login, auth/*, legal, docs) have no client component that reads messages, so they ship none.
  // The signed-in app gets its provider in (app)/layout.tsx (namespaces in src/i18n/namespaces.ts).
  const locale = await getLocale();
  const ta = locale === "ta";
  const theme = themeAttr(resolveTheme((await cookies()).get(THEME_COOKIE)?.value));
  return (
    <html lang={intlTag(locale)} data-theme={theme} data-tenant={tenant?.id ?? "default"} className={`${outfit.variable} ${GeistSans.variable} ${GeistMono.variable}${ta ? ` ${notoSansTamil.variable}` : ""}`} suppressHydrationWarning>
      <head>
        {ta && <style>{TAMIL_CSS}</style>}
      </head>
      <body>{children}<HydrationMarker /></body>
    </html>
  );
}
