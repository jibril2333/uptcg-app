import type { Metadata, Viewport } from "next";
import { buildWorks } from "./card-data";
import { KeepPlace } from "./components/KeepPlace";
import { LegacyDataMigration } from "./components/LegacyDataMigration";
import { SiteNavigation } from "./components/SiteNavigation";
import { WorkThemeProvider } from "./components/WorkTheme";
import { series } from "./series-data";
import "./globals.css";

export const metadata: Metadata = {
  title: "UPTCG｜Union Arena 中文組牌工具",
  description: "Union Arena 全系列繁體中文卡表、智慧組牌與社群牌組工具。",
  icons: {
    icon: "/assets/icon-small.png",
    shortcut: "/assets/icon-small.png",
    apple: "/assets/icon-small.png",
  },
  // Name beneath the icon on the home screen, from where it opens without the bars of the browser.
  appleWebApp: { capable: true, title: "UPTCG", statusBarStyle: "default" },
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
