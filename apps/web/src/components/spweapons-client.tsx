"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchSpweapons } from "@/lib/api";
import {
  ATTR_LABELS_TW,
  type AttrKey,
  type PaginatedResponse,
  RARITY_MAP,
  SPWEAPON_TYPE_MAP,
  type SpweaponDto,
  formatSkillDescription,
} from "@azurbuilder/core";
import { Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

interface Props {
  initialData: PaginatedResponse<SpweaponDto> | null;
}

export function SpweaponsClient({ initialData }: Props) {
  const [data, setData] = useState<PaginatedResponse<SpweaponDto> | null>(initialData);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [type, setType] = useState("");
  const [uniqueOnly, setUniqueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const isFirst = useRef(true);

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    if (type) params.set("type", type);
    if (uniqueOnly) params.set("uniqueOnly", "true");
    params.set("page", String(page));
    params.set("pageSize", "36");
    const res = await fetchSpweapons(params);
    setData(res);
    setLoading(false);
  }, [q, type, uniqueOnly, page]);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void load();
    }, 180);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            台服特殊兵裝（專武）
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            查詢各艦娘專屬兵裝與通用兵裝滿級屬性、隨機浮動上限與特殊斬擊／強化技能
          </p>
        </div>
        {data ? (
          <div className="font-mono text-xs text-zinc-400">
            共 <span className="font-semibold text-zinc-100">{data.total}</span> 件
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-zinc-800/90 bg-zinc-950/80 p-4">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder="搜尋兵裝名稱..."
            className="pl-8 text-xs"
          />
        </div>

        <select
          aria-label="兵裝分類"
          value={type}
          onChange={(e) => {
            setType(e.target.value);
            setPage(1);
          }}
          className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-200"
        >
          <option value="">全部兵裝類型</option>
          {Object.entries(SPWEAPON_TYPE_MAP).map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </select>

        <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={uniqueOnly}
            onChange={(e) => {
              setUniqueOnly(e.target.checked);
              setPage(1);
            }}
            className="h-3.5 w-3.5 rounded accent-zinc-200"
          />
          僅顯示角色專屬兵裝
        </label>
      </div>

      {!data || data.items.length === 0 ? (
        <div className="rounded-lg border border-zinc-800 bg-zinc-950/60 p-12 text-center text-sm text-zinc-500">
          找不到符合條件的特殊兵裝。
        </div>
      ) : (
        <>
          <div
            className={`grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 ${loading ? "opacity-60" : ""}`}
          >
            {data.items.map((sp) => {
              const rarityInfo = RARITY_MAP[sp.rarity];
              return (
                <div
                  key={sp.groupId}
                  className="flex flex-col justify-between rounded-lg border border-zinc-800/90 bg-zinc-950/75 p-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline" style={{ color: rarityInfo?.color }}>
                            {rarityInfo?.shortCode}
                          </Badge>
                          <Badge variant="secondary">
                            {SPWEAPON_TYPE_MAP[sp.type] ?? `類型 ${sp.type}`}
                          </Badge>
                          {sp.uniqueShipGroupId > 0 ? (
                            <Link href={`/ships/${sp.uniqueShipGroupId}`}>
                              <Badge variant="gold" className="hover:bg-amber-500/20">
                                專屬：{sp.uniqueShipName ?? `#${sp.uniqueShipGroupId}`}
                              </Badge>
                            </Link>
                          ) : null}
                        </div>
                        <h2 className="mt-2 text-sm font-semibold text-zinc-100">{sp.name}</h2>
                      </div>
                      <span className="font-mono text-[11px] text-zinc-500">Lv.{sp.maxLevel}</span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[11px]">
                      {sp.attr1 && sp.val1 > 0 ? (
                        <span className="rounded bg-zinc-900 px-2 py-0.5 text-zinc-200">
                          {ATTR_LABELS_TW[sp.attr1 as AttrKey] ?? sp.attr1} +{sp.val1}
                          {sp.val1Random > 0 ? ` (+0~${sp.val1Random})` : ""}
                        </span>
                      ) : null}
                      {sp.attr2 && sp.val2 > 0 ? (
                        <span className="rounded bg-zinc-900 px-2 py-0.5 text-zinc-200">
                          {ATTR_LABELS_TW[sp.attr2 as AttrKey] ?? sp.attr2} +{sp.val2}
                          {sp.val2Random > 0 ? ` (+0~${sp.val2Random})` : ""}
                        </span>
                      ) : null}
                    </div>

                    {sp.effectSkill ? (
                      <div className="mt-3 rounded border border-zinc-800/80 bg-zinc-900/40 p-2.5 text-xs">
                        <div className="font-medium text-zinc-200">{sp.effectSkill.name}</div>
                        <p className="mt-1 leading-relaxed text-zinc-400">
                          {formatSkillDescription(
                            sp.effectSkill.descTemplate,
                            sp.effectSkill.descParams,
                            10,
                          )}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </div>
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
