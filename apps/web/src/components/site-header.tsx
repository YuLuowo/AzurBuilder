"use client";

import { API_BASE_URL } from "@/lib/api";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "首頁" },
  { href: "/ships", label: "艦船" },
  { href: "/equipments", label: "裝備" },
  { href: "/spweapons", label: "兵裝" },
  { href: "/skins", label: "換裝" },
  { href: "/chapters", label: "關卡掉落" },
  { href: "/items", label: "道具" },
  { href: "/builder", label: "配隊" },
  { href: "/tools/cd", label: "CD 調速" },
  { href: "/tools/compare", label: "比較排行" },
  { href: "/tools/tech", label: "艦隊科技" },
  { href: "/games/azurdle", label: "猜艦娘" },
];

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090b]/90 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <Link
            href="/"
            className="shrink-0 text-[15px] font-semibold tracking-tight text-zinc-100 transition-colors hover:text-white"
          >
            AzurBuilder
          </Link>

          <nav className="flex items-center gap-0.5 overflow-x-auto text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {NAV_ITEMS.map((item) => {
              const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "shrink-0 rounded-md px-2 py-1.5 text-xs font-medium transition-colors xl:text-[13px]",
                    active
                      ? "bg-zinc-900 text-zinc-100"
                      : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <a
            href={`${API_BASE_URL}/docs`}
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100"
          >
            API<span className="hidden xl:inline"> Swagger</span>
          </a>
        </div>
      </div>
    </header>
  );
}
