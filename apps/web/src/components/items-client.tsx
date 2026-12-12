"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import { ITEM_TYPE_MAP, type ItemDto, type PaginatedResponse, RARITY_MAP } from "@azurbuilder/core";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface ItemsClientProps {
  initialData: PaginatedResponse<ItemDto> | null;
  initialFilters: {
    q: string;
    type: string;
    rarity: string;
    page: number;
  };
}

const FEATURED_ITEM_TYPES = [
  { code: "", label: "全部分類" },
  { code: "9", label: "裝備設計圖" },
  { code: "7", label: "改造圖紙" },
  { code: "5", label: "科技箱" },
  { code: "4", label: "強化與突破部件" },
  { code: "10", label: "技能教材" },
  { code: "12", label: "科研艦船藍圖" },
  { code: "13", label: "定向藍圖 / 研發" },
  { code: "11", label: "外觀裝備箱" },
];

export function ItemsClient({ initialData, initialFilters }: ItemsClientProps) {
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
    if (merged.type) qs.set("type", merged.type);
    if (merged.rarity) qs.set("rarity", merged.rarity);
    if (merged.page > 1) qs.set("page", String(merged.page));

    startTransition(() => {
      const str = qs.toString();
      router.push(str ? `/items?${str}` : "/items");
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigateWith({ q: searchInput, page: 1 });
  };

  const items = initialData?.items ?? [];
  const totalPages = initialData?.totalPages ?? 1;
  const currentPage = initialFilters.page;

  return (
    <div className="space-y-6">
      <Card className="border-zinc-800 bg-zinc-900/60">
        <CardContent className="space-y-3.5 p-4">
          <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="搜尋道具名稱、設計圖關鍵字（例：設計圖、心智、教材、圖紙）..."
              className="h-9 flex-1 bg-zinc-950/70 text-sm"
            />
            <div className="flex gap-2">
              <Button type="submit" size="sm" disabled={isPending}>
                搜尋
              </Button>
              {(initialFilters.q || initialFilters.type || initialFilters.rarity) && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSearchInput("");
                    navigateWith({ q: "", type: "", rarity: "", page: 1 });
                  }}
                >
                  重設
                </Button>
              )}
            </div>
          </form>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-zinc-500">分類</span>
            {FEATURED_ITEM_TYPES.map((t) => {
              const active = initialFilters.type === t.code;
              return (
                <button
                  key={t.code || "all"}
                  type="button"
                  onClick={() => navigateWith({ type: t.code, page: 1 })}
                  className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                    active
                      ? "border-zinc-400 bg-zinc-100 font-medium text-zinc-950"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-600"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-zinc-500">稀有度</span>
            {[
              { code: "", label: "全部" },
              { code: "6", label: "UR 彩" },
              { code: "5", label: "SSR 金" },
              { code: "4", label: "SR 紫" },
              { code: "3", label: "R 藍" },
              { code: "2", label: "N 白" },
            ].map((r) => {
              const active = initialFilters.rarity === r.code;
              return (
                <button
                  key={r.code || "all-r"}
                  type="button"
                  onClick={() => navigateWith({ rarity: r.code, page: 1 })}
                  className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                    active
                      ? "border-zinc-400 bg-zinc-100 font-medium text-zinc-950"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {items.length === 0 ? (
        <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-12 text-center text-sm text-zinc-400">
          查無符合條件的道具。
        </div>
      ) : (
        <div
          className={`grid gap-3 sm:grid-cols-2 lg:grid-cols-3 ${isPending ? "opacity-60" : ""}`}
        >
          {items.map((item) => {
            const iconUrl = getAssetUrl(item.iconPath);
            const typeLabel = ITEM_TYPE_MAP[item.type] ?? `分類 ${item.type}`;
            const rarityShort = RARITY_MAP[item.rarity]?.shortCode ?? `R${item.rarity}`;

            return (
              <Card
                key={item.itemId}
                className="border-zinc-800/80 bg-zinc-900/50 transition-colors hover:border-zinc-700"
              >
                <CardContent className="flex gap-3 p-3.5">
                  <div
                    className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-zinc-950 ${getRarityFrameClass(item.rarity)}`}
                  >
                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={item.name}
                        loading="lazy"
                        className="h-11 w-11 object-contain"
                      />
                    ) : (
                      <span className={`text-[11px] font-bold ${getRarityTextClass(item.rarity)}`}>
                        {rarityShort}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2
                        className={`truncate text-sm font-semibold ${getRarityTextClass(item.rarity)}`}
                      >
                        {item.name}
                      </h2>
                      <span className="shrink-0 font-mono text-[10px] text-zinc-600">
                        #{item.itemId}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                        {typeLabel}
                      </Badge>
                      <Link
                        href={`/chapters?itemId=${item.itemId}`}
                        className="text-[11px] text-sky-400 hover:underline"
                      >
                        反查掉落關卡 →
                      </Link>
                    </div>
                    {item.desc && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-zinc-400">
                        {item.desc}
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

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
