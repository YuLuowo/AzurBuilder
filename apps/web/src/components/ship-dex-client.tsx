"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type MetaEnumsResponse, fetchShips, getAssetUrl } from "@/lib/api";
import {
  HANDBOOK_TYPE_MAP,
  HULL_TYPE_FALLBACK_MAP,
  type PaginatedResponse,
  RARITY_MAP,
  type ShipListItem,
  getNationalityName,
} from "@azurbuilder/core";
import { RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";

export interface InitialShipFilters {
  q: string;
  nationality: string;
  hullType: string;
  rarity: string;
  handbookType: string;
  hasRetrofit: boolean;
  sort: string;
  order: string;
  page: number;
}

interface Props {
  initialMeta: MetaEnumsResponse | null;
  initialData: PaginatedResponse<ShipListItem> | null;
  initialFilters: InitialShipFilters;
}

export function ShipDexClient({ initialMeta, initialData, initialFilters }: Props) {
  const router = useRouter();
  const [data, setData] = useState<PaginatedResponse<ShipListItem> | null>(initialData);
  const [loading, setLoading] = useState(false);

  const [q, setQ] = useState(initialFilters.q);
  const [nationality, setNationality] = useState(initialFilters.nationality);
  const [hullType, setHullType] = useState(initialFilters.hullType);
  const [rarity, setRarity] = useState(initialFilters.rarity);
  const [handbookType, setHandbookType] = useState(initialFilters.handbookType);
  const [hasRetrofit, setHasRetrofit] = useState(initialFilters.hasRetrofit);
  const [sort, setSort] = useState(initialFilters.sort);
  const [order, setOrder] = useState(initialFilters.order);
  const [page, setPage] = useState(initialFilters.page);

  const isFirstRender = useRef(true);

  const hullOptions = initialMeta?.enums.hull_type ?? Object.values(HULL_TYPE_FALLBACK_MAP);
  const nationOptions = initialMeta?.enums.nationality ?? [];
  const rarityOptions = Object.values(RARITY_MAP);
  const handbookOptions = Object.values(HANDBOOK_TYPE_MAP);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (nationality) params.set("nationality", nationality);
    if (hullType) params.set("hullType", hullType);
    if (rarity) params.set("rarity", rarity);
    if (handbookType) params.set("handbookType", handbookType);
    if (hasRetrofit) params.set("hasRetrofit", "true");
    if (sort !== "index") params.set("sort", sort);
    if (order !== "asc") params.set("order", order);
    if (page > 1) params.set("page", String(page));

    const urlQuery = params.toString();
    router.replace(urlQuery ? `/ships?${urlQuery}` : "/ships", { scroll: false });

    const apiParams = new URLSearchParams(params);
    apiParams.set("sort", sort);
    apiParams.set("order", order);
    apiParams.set("page", String(page));
    apiParams.set("pageSize", "48");

    const res = await fetchShips(apiParams);
    setData(res);
    setLoading(false);
  }, [q, nationality, hullType, rarity, handbookType, hasRetrofit, sort, order, page, router]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void load();
    }, 180);
    return () => clearTimeout(timer);
  }, [load]);

  const hasActiveFilters = Boolean(
    q ||
      nationality ||
      hullType ||
      rarity ||
      handbookType ||
      hasRetrofit ||
      sort !== "index" ||
      order !== "asc",
  );

  const resetFilters = () => {
    setQ("");
    setNationality("");
    setHullType("");
    setRarity("");
    setHandbookType("");
    setHasRetrofit(false);
    setSort("index");
    setOrder("asc");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">台服艦船圖鑑</h1>
              {initialMeta?.twVersion ? (
                <Badge variant="gold">TW v{initialMeta.twVersion}</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              收錄台服實裝艦船資料、突破數值、技能、改造與艦隊科技
            </p>
          </div>
          {data ? (
            <div className="font-mono text-xs text-zinc-400">
              共 <span className="font-semibold text-zinc-100">{data.total}</span> 艘
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/80 p-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <Input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="搜尋船名、英文代號或編號..."
                className="pl-8 text-xs"
              />
            </div>

            <select
              aria-label="篩選陣營"
              value={nationality}
              onChange={(e) => {
                setNationality(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
            >
              <option value="">全部陣營</option>
              {nationOptions.map((n) => (
                <option key={n.code} value={n.code}>
                  {n.nameTw}
                </option>
              ))}
            </select>

            <select
              aria-label="篩選艦種"
              value={hullType}
              onChange={(e) => {
                setHullType(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
            >
              <option value="">全部艦種</option>
              {hullOptions.map((h) => (
                <option key={h.code} value={h.code}>
                  {h.nameTw}
                </option>
              ))}
            </select>

            <select
              aria-label="篩選稀有度"
              value={rarity}
              onChange={(e) => {
                setRarity(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
            >
              <option value="">全部稀有度</option>
              {rarityOptions.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.shortCode} · {r.nameTw}
                </option>
              ))}
            </select>

            <select
              aria-label="篩選圖鑑分類"
              value={handbookType}
              onChange={(e) => {
                setHandbookType(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
            >
              <option value="">全部圖鑑分類</option>
              {handbookOptions.map((hb) => (
                <option key={hb.code} value={hb.code}>
                  {hb.nameTw}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/70 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-zinc-300">
                <input
                  type="checkbox"
                  checked={hasRetrofit}
                  onChange={(e) => {
                    setHasRetrofit(e.target.checked);
                    setPage(1);
                  }}
                  className="h-3.5 w-3.5 rounded border-zinc-700 bg-zinc-950 accent-zinc-200"
                />
                僅顯示可改造
              </label>

              <div className="flex items-center gap-2">
                <span className="text-zinc-500">排序</span>
                <select
                  aria-label="排序方式"
                  value={`${sort}:${order}`}
                  onChange={(e) => {
                    const [s, o] = e.target.value.split(":");
                    setSort(s ?? "index");
                    setOrder(o ?? "asc");
                    setPage(1);
                  }}
                  className="h-7 rounded border border-zinc-800 bg-zinc-950 px-2 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
                >
                  <option value="index:asc">圖鑑編號（升冪）</option>
                  <option value="rarity:desc">稀有度（高 → 低）</option>
                  <option value="name:asc">艦船名稱</option>
                </select>
              </div>
            </div>

            {hasActiveFilters ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-7 px-2 text-xs"
              >
                <RotateCcw className="h-3 w-3" />
                重設篩選
              </Button>
            ) : null}
          </div>
        </div>
      </section>

      {/* Ship Roster Grid (Crisp 72x72 icons, never upscaled/blurry) */}
      {!data ? (
        <div className="rounded-lg border border-zinc-800 bg-zinc-950 p-10 text-center">
          <p className="text-sm font-medium text-zinc-200">目前無法連線至 AzurBuilder API</p>
          <p className="mt-1.5 text-xs text-zinc-500">
            請確認後端服務與 Neon PostgreSQL 連線正常。
          </p>
        </div>
      ) : data.items.length === 0 ? (
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-12 text-center text-sm text-zinc-500">
          找不到符合篩選條件的艦船。
        </div>
      ) : (
        <>
          <div
            className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 ${
              loading ? "opacity-60 transition-opacity" : ""
            }`}
          >
            {data.items.map((ship) => {
              const rarityInfo = RARITY_MAP[ship.rarity];
              const hullInfo = HULL_TYPE_FALLBACK_MAP[ship.hullType];
              const iconUrl = getAssetUrl(ship.iconPath);
              const frameClass = getRarityFrameClass(ship.rarity);
              const textClass = getRarityTextClass(ship.rarity);

              return (
                <Link
                  key={ship.groupId}
                  href={`/ships/${ship.groupId}`}
                  className="group flex items-center gap-3 rounded-lg border border-zinc-800/85 bg-zinc-950/75 p-2.5 transition-colors hover:border-zinc-600 hover:bg-zinc-900/70"
                >
                  {/* 鎖定 72x72 原生銳利尺寸（原圖 ~128px，不放大不模糊） */}
                  <div
                    className={`relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-md bg-zinc-900 ${frameClass}`}
                  >
                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={ship.name}
                        width={72}
                        height={72}
                        loading="lazy"
                        className="h-[72px] w-[72px] object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-[10px] text-zinc-600">
                        #{ship.indexId}
                      </div>
                    )}
                    <span className="absolute bottom-0.5 left-0.5 rounded bg-zinc-950/85 px-1 py-0.2 font-mono text-[9px] font-semibold text-zinc-200">
                      {hullInfo?.shortCode ?? ship.hullType}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-sm font-medium text-zinc-100 group-hover:text-white">
                        {ship.name}
                      </span>
                      {ship.hasRetrofit ? (
                        <Badge variant="gold" className="shrink-0 px-1 py-0 text-[10px]">
                          改
                        </Badge>
                      ) : null}
                    </div>

                    {ship.englishName ? (
                      <div className="mt-0.5 truncate text-[11px] text-zinc-500">
                        {ship.englishName}
                      </div>
                    ) : null}

                    <div className="mt-1.5 flex items-center justify-between text-[11px]">
                      <span className="truncate text-zinc-400">
                        {getNationalityName(ship.nationality)} · {hullInfo?.nameTw ?? ship.hullType}
                      </span>
                      <span
                        className={`ml-2 shrink-0 font-mono text-[11px] font-semibold ${textClass}`}
                      >
                        {rarityInfo?.shortCode ?? ship.rarity}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {data.totalPages > 1 ? (
            <div className="flex items-center justify-center gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                上一頁
              </Button>
              <span className="font-mono text-xs text-zinc-400">
                {data.page} / {data.totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
              >
                下一頁
              </Button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
