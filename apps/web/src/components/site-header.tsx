"use client";

import { API_BASE_URL } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ChevronDown, ExternalLink, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

interface NavSubItem {
  href: string;
  label: string;
  desc: string;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavSubItem[];
}

const DEX_GROUP: NavGroup = {
  id: "dex",
  label: "圖鑑百科",
  items: [
    { href: "/ships", label: "艦船圖鑑", desc: "台服全艦船篩選、Lv.1–125 數值與技能" },
    { href: "/equipments", label: "裝備圖鑑", desc: "+0~+13 強化屬性、傷害與實測射速" },
    { href: "/spweapons", label: "特殊兵裝", desc: "專屬與通用特殊兵裝（專武）圖鑑" },
    { href: "/skins", label: "換裝與台詞", desc: "Live2D／動態立繪畫廊與台詞全文搜尋" },
    { href: "/live2d", label: "Live2D 互動預覽", desc: "165+ 款換裝即時觸摸互動、動作與台詞字幕" },
    { href: "/items", label: "道具與設計圖", desc: "裝備設計圖、改造圖紙與物資反查" },
  ],
};

const TOOLS_GROUP: NavGroup = {
  id: "tools",
  label: "輔助工具",
  items: [
    { href: "/tools/cd", label: "CD 調速計算機", desc: "航母空襲與戰列主炮海倫娜雷達時間軸" },
    {
      href: "/tools/compare",
      label: "艦船比較與排行",
      desc: "2~4 艘並排對照與有效耐久 eHP Top 50",
    },
    { href: "/tools/tech", label: "艦隊科技追蹤", desc: "Lv.120 科技點屬性反查與個人進度清單" },
    { href: "/games/azurdle", label: "每日猜艦娘", desc: "Azurdle 每日推理挑戰與無限練習模式" },
  ],
};

function isPathActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function isGroupActive(pathname: string, group: NavGroup): boolean {
  return group.items.some((item) => isPathActive(pathname, item.href));
}

function DesktopDropdown({
  group,
  pathname,
  openId,
  setOpenId,
}: {
  group: NavGroup;
  pathname: string;
  openId: string | null;
  setOpenId: (id: string | null) => void;
}) {
  const isOpen = openId === group.id;
  const active = isGroupActive(pathname, group);

  return (
    <div
      className="relative"
      onMouseEnter={() => setOpenId(group.id)}
      onMouseLeave={() => setOpenId(null)}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        onClick={() => setOpenId(isOpen ? null : group.id)}
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
          active || isOpen
            ? "bg-zinc-900 text-zinc-100"
            : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200",
        )}
      >
        <span>{group.label}</span>
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 text-zinc-500 transition-transform duration-150",
            isOpen && "rotate-180 text-zinc-300",
          )}
        />
      </button>

      {isOpen ? (
        <div className="absolute top-full left-0 z-50 pt-1.5">
          <div
            role="menu"
            className="w-72 rounded-lg border border-zinc-800 bg-[#0d0d11]/98 p-1.5 shadow-2xl ring-1 ring-black/40 backdrop-blur-md"
          >
            {group.items.map((item) => {
              const itemActive = isPathActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  role="menuitem"
                  onClick={() => setOpenId(null)}
                  className={cn(
                    "block rounded-md px-3 py-2 transition-colors",
                    itemActive
                      ? "bg-zinc-800/90 text-zinc-50"
                      : "text-zinc-300 hover:bg-zinc-900 hover:text-zinc-100",
                  )}
                >
                  <div className="text-[13px] font-medium leading-snug">{item.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-zinc-500">{item.desc}</div>
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  // 路由切換時自動收合所有選單
  // biome-ignore lint/correctness/useExhaustiveDependencies: close menus whenever route changes
  useEffect(() => {
    setOpenDropdownId(null);
    setMobileOpen(false);
  }, [pathname]);

  // 點擊外部或按 Escape 時收合
  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenDropdownId(null);
        setMobileOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenDropdownId(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#09090b]/90 backdrop-blur-md"
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="shrink-0 text-[15px] font-semibold tracking-tight text-zinc-100 transition-colors hover:text-white"
          >
            AzurBuilder
          </Link>

          {/* Desktop Grouped Navigation */}
          <nav aria-label="主導覽列" className="hidden items-center gap-1 md:flex">
            <Link
              href="/"
              className={cn(
                "rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                isPathActive(pathname, "/")
                  ? "bg-zinc-900 text-zinc-100"
                  : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200",
              )}
            >
              首頁
            </Link>

            <DesktopDropdown
              group={DEX_GROUP}
              pathname={pathname}
              openId={openDropdownId}
              setOpenId={setOpenDropdownId}
            />

            <Link
              href="/chapters"
              className={cn(
                "rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                isPathActive(pathname, "/chapters")
                  ? "bg-zinc-900 text-zinc-100"
                  : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200",
              )}
            >
              關卡掉落
            </Link>

            <Link
              href="/builder"
              className={cn(
                "rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                isPathActive(pathname, "/builder")
                  ? "bg-zinc-900 text-zinc-100"
                  : "text-zinc-400 hover:bg-zinc-900/60 hover:text-zinc-200",
              )}
            >
              艦隊配隊
            </Link>

            <DesktopDropdown
              group={TOOLS_GROUP}
              pathname={pathname}
              openId={openDropdownId}
              setOpenId={setOpenDropdownId}
            />
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href={`${API_BASE_URL}/docs`}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-medium text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 md:inline-flex"
          >
            API Swagger
            <ExternalLink className="h-3 w-3 text-zinc-500" />
          </a>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            aria-label={mobileOpen ? "關閉選單" : "開啟選單"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-zinc-800 bg-zinc-950 text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100 md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Grouped Drawer */}
      {mobileOpen ? (
        <div className="max-h-[calc(100vh-3.5rem)] overflow-y-auto border-t border-zinc-800/80 bg-[#09090b] px-4 py-4 md:hidden">
          <div className="space-y-5">
            <div className="grid grid-cols-3 gap-2">
              {[
                { href: "/", label: "首頁" },
                { href: "/chapters", label: "關卡掉落" },
                { href: "/builder", label: "艦隊配隊" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "rounded-md border px-3 py-2 text-center text-xs font-medium transition-colors",
                    isPathActive(pathname, link.href)
                      ? "border-zinc-600 bg-zinc-900 text-zinc-100"
                      : "border-zinc-800 bg-zinc-950 text-zinc-300",
                  )}
                >
                  {link.label}
                </Link>
              ))}
            </div>

            {[DEX_GROUP, TOOLS_GROUP].map((group) => (
              <div key={group.id} className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                  {group.label}
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        "rounded-md border px-3 py-2 transition-colors",
                        isPathActive(pathname, item.href)
                          ? "border-zinc-700 bg-zinc-900 text-zinc-100"
                          : "border-zinc-800/70 bg-zinc-950/60 text-zinc-300 hover:border-zinc-700",
                      )}
                    >
                      <div className="text-xs font-medium">{item.label}</div>
                      <div className="mt-0.5 text-[11px] text-zinc-500">{item.desc}</div>
                    </Link>
                  ))}
                </div>
              </div>
            ))}

            <div className="border-t border-zinc-800/80 pt-3">
              <a
                href={`${API_BASE_URL}/docs`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-300"
              >
                <span>API Swagger 文件</span>
                <ExternalLink className="h-3.5 w-3.5 text-zinc-500" />
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </header>
  );
}
