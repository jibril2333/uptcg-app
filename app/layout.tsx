import type { Metadata, Viewport } from "next";
import { buildWorks } from "./card-data";
import { KeepPlace } from "./components/KeepPlace";
import { LegacyDataMigration } from "./components/LegacyDataMigration";
import { SiteNavigation } from "./components/SiteNavigation";
import { WorkThemeProvider } from "./components/WorkTheme";
import { series } from "./series-data";
import { SITE_ICON, SITE_NAME, SITE_SHORT_NAME } from "./site";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s｜${SITE_SHORT_NAME}` },
  description: "UNION ARENA 卡表、牌组与收藏管理。",
  icons: {
    icon: SITE_ICON,
    shortcut: SITE_ICON,
    // A phone needs a bitmap, and rounds the corners itself.
    apple: "/icon-180.png",
  },
  // Name beneath the icon on the home screen, from where it opens without the bars of the browser.
  appleWebApp: { capable: true, title: SITE_SHORT_NAME, statusBarStyle: "default" },
};

// The tab bar reaches the lower edge of the screen, beneath the home indicator.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const seriesCodes = [...new Set([
    ...series.map((item) => item.code),
    ...buildWorks().map((work) => work.code),
  ])];
  return (
    <html lang="zh-Hant">
      <body>
        <WorkThemeProvider>
          <LegacyDataMigration seriesCodes={seriesCodes} />
          <KeepPlace />
          <div className="site-shell">
            <SiteNavigation />
            {children}
          </div>
        </WorkThemeProvider>
      </body>
    </html>
  );
}
