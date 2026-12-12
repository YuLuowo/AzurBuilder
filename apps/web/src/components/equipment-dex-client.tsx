"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type MetaEnumsResponse, fetchEquipments, getAssetUrl } from "@/lib/api";
import {
  ATTR_LABELS_TW,
  type AttrKey,
  EQUIP_TYPE_FALLBACK_MAP,
  type EquipmentListItem,
  type PaginatedResponse,
  RARITY_MAP,
  getNationalityName,
} from "@azurbuilder/core";
import { RotateCcw, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";

export interface InitialEquipFilters {
  q: string;
  type: string;
  rarity: string;
  nationality: string;
  sort: string;
  order: string;
  page: number;
}

interface Props {
  initialMeta: MetaEnumsResponse | null;
  initialData: PaginatedResponse<EquipmentListItem> | null;
  initialFilters: InitialEquipFilters;
}

export function EquipmentDexClient({ initialMeta, initialData, initialFilters }: Props) {
  const router = useRouter();
  const [data, setData] = useState<PaginatedResponse<EquipmentListItem> | null>(initialData);
  const [loading, setLoading] = useState(false);

  const [q, setQ] = useState(initialFilters.q);
  const [type, setType] = useState(initialFilters.type);
  const [rarity, setRarity] = useState(initialFilters.rarity);
  const [nationality, setNationality] = useState(initialFilters.nationality);
  const [sort, setSort] = useState(initialFilters.sort);
  const [order, setOrder] = useState(initialFilters.order);
  const [page, setPage] = useState(initialFilters.page);

  const isFirstRender = useRef(true);

  const equipTypeOptions = Object.values(EQUIP_TYPE_FALLBACK_MAP).map((e) => ({
    code: e.code,
    nameTw: e.nameTw,
  }));
  const nationOptions = initialMeta?.enums.nationality ?? [];
  const rarityOptions = Object.values(RARITY_MAP);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (type) params.set("type", type);
    if (rarity) params.set("rarity", rarity);
    if (nationality) params.set("nationality", nationality);
    if (sort !== "rarity") params.set("sort", sort);
    if (order !== "desc") params.set("order", order);
    if (page > 1) params.set("page", String(page));

    const qs = params.toString();
    router.replace(qs ? `/equipments?${qs}` : "/equipments", { scroll: false });

    const apiParams = new URLSearchParams(params);
    apiParams.set("sort", sort);
    apiParams.set("order", order);
    apiParams.set("page", String(page));
    apiParams.set("pageSize", "48");

    const res = await fetchEquipments(apiParams);
    setData(res);
    setLoading(false);
  }, [q, type, rarity, nationality, sort, order, page, router]);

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

  const hasFilters = Boolean(
    q || type || rarity || nationality || sort !== "rarity" || order !== "desc",
  );

  const resetFilters = () => {
    setQ("");
    setType("");
    setRarity("");
    setNationality("");
    setSort("rarity");
    setOrder("desc");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">台服裝備圖鑑</h1>
              {initialMeta?.twVersion ? (
                <Badge variant="gold">TW v{initialMeta.twVersion}</Badge>
              ) : null}
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              收錄台服全部主炮、魚雷、艦載機、防空炮與設備之 +0~+13 屬性與基準射速
            </p>
          </div>
          {data ? (
            <div className="font-mono text-xs text-zinc-400">
              共 <span className="font-semibold text-zinc-100">{data.total}</span> 件
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/80 p-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <Input
                type="text"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder="搜尋裝備名稱（例：406、彩雷、天雷、海狸）..."
                className="pl-8 text-xs"
              />
            </div>

            <select
              aria-label="裝備類型"
              value={type}
              onChange={(e) => {
                setType(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
            >
              <option value="">全部裝備類型</option>
              {equipTypeOptions.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.nameTw}
                </option>
              ))}
            </select>

            <select
              aria-label="稀有度"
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
              aria-label="陣營"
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
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/70 pt-3 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-zinc-500">排序</span>
              <select
                aria-label="裝備排序"
                value={`${sort}:${order}`}
                onChange={(e) => {
                  const [s, o] = e.target.value.split(":");
                  setSort(s ?? "rarity");
                  setOrder(o ?? "desc");
                  setPage(1);
                }}
                className="h-7 rounded border border-zinc-800 bg-zinc-950 px-2 text-xs text-zinc-200"
              >
                <option value="rarity:desc">稀有度（高 → 低）</option>
                <option value="reload:asc">基準射速（快 → 慢）</option>
                <option value="name:asc">裝備名稱</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Link href="/spweapons" className="text-xs text-zinc-400 hover:text-zinc-100">
                前往特殊兵裝（專武）→
              </Link>
              {hasFilters ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-7 px-2 text-xs"
                >
                  <RotateCcw className="h-3 w-3" />
                  重設
                </Button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {!data || data.items.length === 0 ? (
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-12 text-center text-sm text-zinc-500">
          找不到符合條件的裝備。
        </div>
      ) : (
        <>
          <div
            className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 ${
              loading ? "opacity-60 transition-opacity" : ""
            }`}
          >
            {data.items.map((eq) => {
              const iconUrl = getAssetUrl(eq.iconPath);
              const rarityInfo = RARITY_MAP[eq.rarity];
              const frameClass = getRarityFrameClass(eq.rarity);
              const textClass = getRarityTextClass(eq.rarity);
              const typeLabel = EQUIP_TYPE_FALLBACK_MAP[eq.type]?.nameTw ?? `類型 ${eq.type}`;
              const attrEntries = Object.entries(eq.maxAttrs);

              return (
                <Link
                  key={eq.groupId}
                  href={`/equipments/${eq.groupId}`}
                  className="group flex items-center gap-3 rounded-lg border border-zinc-800/85 bg-zinc-950/75 p-2.5 transition-colors hover:border-zinc-600 hover:bg-zinc-900/70"
                >
                  <div
                    className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-md bg-zinc-900 ${frameClass}`}
                  >
                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={eq.name}
                        width={56}
                        height={56}
                        loading="lazy"
                        className="h-14 w-14 object-contain p-0.5"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-mono text-[10px] text-zinc-600">
                        EQ
                      </div>
                    )}
                    <span className="absolute bottom-0.5 right-0.5 rounded bg-zinc-950/85 px-1 font-mono text-[9px] text-zinc-300">
                      T{eq.tech}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-medium text-zinc-100 group-hover:text-white">
                        {eq.name}
                      </span>
                      <span className={`shrink-0 font-mono text-[11px] font-semibold ${textClass}`}>
                        {rarityInfo?.shortCode}
                      </span>
                    </div>

                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <span>{typeLabel}</span>
                      <span className="text-zinc-700">·</span>
                      <span>{getNationalityName(eq.nationality)}</span>
                      {eq.baseReloadSec ? (
                        <>
                          <span className="text-zinc-700">·</span>
                          <span className="font-mono text-zinc-300">{eq.baseReloadSec}s</span>
                        </>
                      ) : null}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                      {attrEntries.map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                        >
                          {ATTR_LABELS_TW[k as AttrKey] ?? k} +{v}
                        </span>
                      ))}
                      {eq.maxDamageText ? (
                        <span className="rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                          傷害 {eq.maxDamageText.replace(/<\[WAVE\]>/gi, "/波")}
                        </span>
                      ) : null}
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
