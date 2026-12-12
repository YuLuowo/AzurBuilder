import { SiteHeader } from "@/components/site-header";
import { API_BASE_URL, SITE_URL } from "@/lib/api";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "AzurBuilder — 碧藍航線台服資料庫與圖鑑工具",
    template: "%s | AzurBuilder",
  },
  description:
    "專為碧藍航線台服（TW）打造的繁體中文艦船圖鑑、Lv.1–125 面板數值試算器、換裝立繪、技能參數、艦隊科技點與語音台詞資料庫，每週同步台服最新版本。",
  keywords: [
    "碧藍航線",
    "碧藍航線台服",
    "碧藍航線圖鑑",
    "Azur Lane TW",
    "AzurBuilder",
    "艦船數值計算機",
    "艦隊科技",
    "碧藍航線資料庫",
  ],
  authors: [{ name: "AzurBuilder" }],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "zh_TW",
    url: SITE_URL,
    siteName: "AzurBuilder",
    title: "AzurBuilder — 碧藍航線台服資料庫與圖鑑工具",
    description:
      "收錄碧藍航線台服（TW）實裝艦船數值、Lv.1–125 互動計算機、技能等級試算、換裝立繪與繁中語音台詞。",
  },
  twitter: {
    card: "summary_large_image",
    title: "AzurBuilder — 碧藍航線台服資料庫",
    description: "碧藍航線台服繁體中文艦船圖鑑、數值試算器與公開 OpenAPI 資料平台。",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-TW">
      <body className="min-h-screen bg-[#09090b] text-zinc-100 antialiased">
        <SiteHeader />

        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>

        <footer className="mt-20 border-t border-zinc-800/80 bg-zinc-950/50">
          <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <div className="font-medium text-zinc-300">AzurBuilder</div>
              <p className="mt-1">
                碧藍航線台服（TW）非官方資料庫與輔助工具。遊戲素材與角色版權均歸原開發與台服代理商所有。
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-zinc-400">
              <Link href="/" className="hover:text-zinc-200">
                首頁
              </Link>
              <Link href="/ships" className="hover:text-zinc-200">
                艦船圖鑑
              </Link>
              <a
                href={`${API_BASE_URL}/docs`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-zinc-200"
              >
                Swagger API
              </a>
              <a href="/llms.txt" className="hover:text-zinc-200">
                llms.txt
              </a>
              <a href="/sitemap.xml" className="hover:text-zinc-200">
                Sitemap
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
