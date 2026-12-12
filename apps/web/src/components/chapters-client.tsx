"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import {
  type ChapterDto,
  HULL_TYPE_FALLBACK_MAP,
  type PaginatedResponse,
  RARITY_MAP,
} from "@azurbuilder/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface ChaptersClientProps {
  initialData: PaginatedResponse<ChapterDto> | null;
  initialFilters: {
    q: string;
    category: string;
    mapId: string;
    shipGroupId: string;
    itemId: string;
    page: number;
  };
}

const CATEGORY_TABS = [
  { key: "normal", label: "主線普通" },
  { key: "hard", label: "主線困難" },
  { key: "event", label: "活動關卡" },
  { key: "", label: "全部關卡" },
];

const WORLDS = Array.from({ length: 16 }, (_, idx) => idx + 1);

export function ChaptersClient({ initialData, initialFilters }: ChaptersClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchInput, setSearchInput] = useState(initialFilters.q);

  const navigateWith = (next: Partial<typeof initialFilters>) => {
    const merged = {
      ...initialFilters,
      ...next,
      page: next.page ?? 1,
    };
    const qs = new URLSearchParams();
    if (merged.q.trim()) qs.set("q", merged.q.trim());
    if (merged.category) qs.set("category", merged.category);
    if (merged.mapId) qs.set("mapId", merged.mapId);
    if (merged.shipGroupId) qs.set("shipGroupId", merged.shipGroupId);
    if (merged.itemId) qs.set("itemId", merged.itemId);
    if (merged.page > 1) qs.set("page", String(merged.page));

    startTransition(() => {
      const str = qs.toString();
      router.push(str ? `/chapters?${str}` : "/chapters");
    });
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    // 搜尋艦船名或設計圖時，自動放寬分類（除非使用者原本就限定）
    navigateWith({
      q: searchInput,
      category: searchInput.trim() ? "" : initialFilters.category || "normal",
      mapId: "",
      shipGroupId: "",
      itemId: "",
      page: 1,
    });
  };

  const chapters = initialData?.items ?? [];
  const totalPages = initialData?.totalPages ?? 1;
  const currentPage = initialFilters.page;

  return (
    <div className="space-y-6">
      {/* 篩選列 */}
      <Card className="border-zinc-800 bg-zinc-900/60">
        <CardContent className="space-y-4 p-4">
          <form onSubmit={handleSearch} className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="搜尋關卡號（3-4、14-4）、掉落艦船名（赤城、碉堡山、紐奧良）或裝備設計圖..."
              className="h-9 flex-1 bg-zinc-950/70 text-sm"
            />
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={isPending}>
                搜尋打撈
              </Button>
              {(initialFilters.q ||
                initialFilters.mapId ||
                initialFilters.shipGroupId ||
                initialFilters.itemId) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchInput("");
                    navigateWith({
                      q: "",
                      category: "normal",
                      mapId: "",
                      shipGroupId: "",
                      itemId: "",
                      page: 1,
                    });
                  }}
                >
                  重設條件
                </Button>
              )}
            </div>
          </form>

          {/* 分類切換 */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-500">海域分類</span>
            {CATEGORY_TABS.map((tab) => {
              const active = initialFilters.category === tab.key;
              return (
                <button
                  key={tab.key || "all"}
                  type="button"
                  onClick={() =>
                    navigateWith({
                      category: tab.key,
                      mapId: tab.key === "event" ? "" : initialFilters.mapId,
                      page: 1,
                    })
                  }
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-zinc-400 bg-zinc-100 text-zinc-950"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-600"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* 主線章節快速篩選 */}
          {(initialFilters.category === "normal" || initialFilters.category === "hard") && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-zinc-500">章節</span>
              <button
                type="button"
                onClick={() => navigateWith({ mapId: "", page: 1 })}
                className={`rounded border px-2 py-0.5 text-xs transition-colors ${
                  !initialFilters.mapId
                    ? "border-zinc-400 bg-zinc-200 text-zinc-950"
                    : "border-zinc-800 bg-zinc-950/50 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                }`}
              >
                全部
              </button>
              {WORLDS.map((w) => {
                const active = initialFilters.mapId === String(w);
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() => navigateWith({ mapId: String(w), page: 1 })}
                    className={`rounded border px-2 py-0.5 text-xs tabular-nums transition-colors ${
                      active
                        ? "border-zinc-400 bg-zinc-200 font-semibold text-zinc-950"
                        : "border-zinc-800 bg-zinc-950/50 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                    }`}
                  >
                    第 {w} 章
                  </button>
                );
              })}
            </div>
          )}

          {/* 快捷熱門打撈點 */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
            <span>熱門打撈：</span>
            {[
              { label: "3-4 吃喝", q: "3-4" },
              { label: "6-4 夕立", q: "6-4" },
              { label: "12-4 練級", q: "12-4" },
              { label: "13-4 碉堡山", q: "13-4" },
              { label: "14-4 紐奧良", q: "14-4" },
              { label: "15-4 休士頓 II", q: "15-4" },
            ].map((chip) => (
              <button
                key={chip.q}
                type="button"
                onClick={() => {
                  setSearchInput(chip.q);
                  navigateWith({
                    q: chip.q,
                    category: "normal",
                    mapId: "",
                    shipGroupId: "",
                    itemId: "",
                    page: 1,
                  });
                }}
                className="rounded border border-zinc-800 bg-zinc-950/60 px-2 py-0.5 text-zinc-300 transition-colors hover:border-zinc-600 hover:text-zinc-100"
              >
                {chip.label}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 關卡卡片列表 */}
      {chapters.length === 0 ? (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-12 text-center text-sm text-zinc-400">
          找不到符合條件的關卡，請嘗試不同關卡號或艦船關鍵字。
        </div>
      ) : (
        <div className={`grid gap-4 ${isPending ? "opacity-60" : ""}`}>
          {chapters.map((ch) => {
            const catLabel =
              ch.category === "hard"
                ? "主線困難"
                : ch.category === "event"
                  ? "活動關卡"
                  : "主線普通";
            const catClass =
              ch.category === "hard"
                ? "border-rose-500/40 bg-rose-500/10 text-rose-300"
                : ch.category === "event"
                  ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-300"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300";

            const hasOilCap = ch.oilLimitMob > 0 || ch.oilLimitBoss > 0;

            return (
              <Card
                key={ch.chapterId}
                className="border-zinc-800/90 bg-zinc-900/50 transition-colors hover:border-zinc-700"
              >
                <CardContent className="p-4 sm:p-5">
                  {/* 標頭資訊 */}
                  <div className="flex flex-col gap-3 border-b border-zinc-800/70 pb-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-sm font-bold text-zinc-950">
                          {ch.chapterCode}
                        </span>
                        <h2 className="text-base font-semibold text-zinc-100">{ch.name}</h2>
                        <Badge variant="outline" className={`text-[11px] ${catClass}`}>
                          {catLabel}
                        </Badge>
                        {ch.unlockLevel > 1 && (
                          <span className="text-xs text-zinc-500">解鎖 Lv.{ch.unlockLevel}</span>
                        )}
                      </div>
                      {ch.profiles && (
                        <p className="line-clamp-2 text-xs leading-relaxed text-zinc-400">
                          {ch.profiles}
                        </p>
                      )}
                    </div>

                    {/* 數值面板（敵人等級、鎖油、制空、經驗） */}
                    <div className="flex flex-wrap gap-2 text-xs">
                      <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5">
                        <div className="text-[10px] text-zinc-500">敵艦等級</div>
                        <div className="font-mono font-semibold text-zinc-200">
                          道中 {ch.mobLevelMin}
                          {ch.mobLevelMax > ch.mobLevelMin ? `~${ch.mobLevelMax}` : ""} / Boss{" "}
                          {ch.bossLevel}
                        </div>
                      </div>
                      {hasOilCap && (
                        <div className="rounded border border-amber-500/30 bg-amber-500/5 px-2.5 py-1.5">
                          <div className="text-[10px] text-amber-400/80">鎖油上限（道/王/潛）</div>
                          <div className="font-mono font-semibold text-amber-200">
                            {ch.oilLimitMob} / {ch.oilLimitBoss}
                            {ch.oilLimitSub > 0 ? ` / ${ch.oilLimitSub}` : ""}
                          </div>
                        </div>
                      )}
                      {ch.airDominance > 0 && (
                        <div className="rounded border border-sky-500/30 bg-sky-500/5 px-2.5 py-1.5">
                          <div className="text-[10px] text-sky-400/80">制空（空優/空確）</div>
                          <div className="font-mono font-semibold text-sky-200">
                            {ch.airDominance} / {ch.bestAirDominance || "—"}
                          </div>
                        </div>
                      )}
                      {ch.bossExp > 0 && (
                        <div className="rounded border border-zinc-800 bg-zinc-950/70 px-2.5 py-1.5">
                          <div className="text-[10px] text-zinc-500">Boss 基礎經驗</div>
                          <div className="font-mono font-semibold text-zinc-200">{ch.bossExp}</div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 掉落內容 */}
                  <div className="mt-3.5 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
                    {/* 可打撈艦船 */}
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-medium text-zinc-400">
                          可打撈艦船（{ch.dropShips.length}）
                        </span>
                      </div>
                      {ch.dropShips.length === 0 ? (
                        <p className="text-xs text-zinc-600">此關卡無標註艦船掉落</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {ch.dropShips.map((ship) => {
                            const iconUrl = getAssetUrl(ship.iconPath);
                            const hullShort =
                              HULL_TYPE_FALLBACK_MAP[ship.hullType]?.shortCode ?? "";
                            return (
                              <Link
                                key={ship.groupId}
                                href={`/ships/${ship.groupId}`}
                                title={`${ship.name} (${RARITY_MAP[ship.rarity]?.shortCode ?? ""})`}
                                className="group flex w-[60px] flex-col items-center gap-1"
                              >
                                <div
                                  className={`relative h-12 w-12 overflow-hidden rounded-md bg-zinc-950 transition-transform group-hover:scale-105 ${getRarityFrameClass(ship.rarity)}`}
                                >
                                  {iconUrl ? (
                                    <img
                                      src={iconUrl}
                                      alt={ship.name}
                                      loading="lazy"
                                      className="h-full w-full object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-500">
                                      {hullShort}
                                    </div>
                                  )}
                                  {ship.rarity >= 5 && (
                                    <span className="absolute right-0 bottom-0 rounded-tl bg-zinc-950/85 px-1 text-[9px] font-bold text-amber-300">
                                      {RARITY_MAP[ship.rarity]?.shortCode}
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={`w-full truncate text-center text-[11px] leading-tight ${getRarityTextClass(ship.rarity)}`}
                                >
                                  {ship.name}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 掉落設計圖與道具 */}
                    <div>
                      <div className="mb-2 text-xs font-medium text-zinc-400">
                        掉落設計圖與物資（{ch.dropItems.length}）
                      </div>
                      {ch.dropItems.length === 0 ? (
                        <p className="text-xs text-zinc-600">此關卡無標註設計圖或道具掉落</p>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {ch.dropItems.map((it) => {
                            const iconUrl = getAssetUrl(it.iconPath);
                            return (
                              <Link
                                key={it.itemId}
                                href={`/items?q=${encodeURIComponent(it.name)}`}
                                className={`flex items-center gap-1.5 rounded-md bg-zinc-950/75 px-2 py-1 text-xs transition-colors hover:bg-zinc-900 ${getRarityFrameClass(it.rarity)}`}
                              >
                                {iconUrl && (
                                  <img
                                    src={iconUrl}
                                    alt={it.name}
                                    loading="lazy"
                                    className="h-5 w-5 shrink-0 rounded object-contain"
                                  />
                                )}
                                <span
                                  className={`max-w-[160px] truncate ${getRarityTextClass(it.rarity)}`}
                                >
                                  {it.name}
                                </span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* 分頁 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage <= 1 || isPending}
            onClick={() => navigateWith({ page: currentPage - 1 })}
          >
            上一頁
          </Button>
          <span className="px-3 text-xs text-zinc-400 tabular-nums">
            第 {currentPage} / {totalPages} 頁
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages || isPending}
            onClick={() => navigateWith({ page: currentPage + 1 })}
          >
            下一頁
          </Button>
        </div>
      )}
    </div>
  );
}
