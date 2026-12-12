"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type FleetTechShipRow, getAssetUrl } from "@/lib/api";
import {
  FLEET_TECH_ATTR_MAP,
  HULL_TYPE_FALLBACK_MAP,
  RARITY_MAP,
  getNationalityName,
} from "@azurbuilder/core";
import { Check, Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "azurbuilder_fleet_tech_lv120_v1";

interface Props {
  ships: FleetTechShipRow[];
}

export function FleetTechClient({ ships }: Props) {
  const [q, setQ] = useState("");
  const [targetHull, setTargetHull] = useState("7"); // 預設看航母 CV 科技（裝填/航空最常用）
  const [levelAttrFilter, setLevelAttrFilter] = useState("6"); // 預設看「裝填」
  const [onlyUnchecked, setOnlyUnchecked] = useState(false);
  const [completedIds, setCompletedIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as number[];
        if (Array.isArray(parsed)) setCompletedIds(new Set(parsed));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleCompleted = (groupId: number) => {
    setCompletedIds((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const hullNum = targetHull ? Number(targetHull) : null;
    const attrStr = levelAttrFilter || null;

    return ships.filter((ship) => {
      const ft = ship.fleetTech;
      if (query && !ship.name.toLowerCase().includes(query)) return false;

      if (hullNum !== null) {
        const matchesLevelHull = ft.addLevelShipTypes?.includes(hullNum);
        const matchesGetHull = ft.addGetShipTypes?.includes(hullNum);
        if (!matchesLevelHull && !matchesGetHull) return false;
      }

      if (attrStr !== null && ft.addLevelAttr !== attrStr) {
        return false;
      }

      if (onlyUnchecked && completedIds.has(ship.groupId)) {
        return false;
      }

      return true;
    });
  }, [ships, q, targetHull, levelAttrFilter, onlyUnchecked, completedIds]);

  const unlockedSummary = useMemo(() => {
    const totals: Record<string, number> = {};
    let unlockedPoints = 0;
    const hullNum = targetHull ? Number(targetHull) : null;

    for (const ship of ships) {
      if (!completedIds.has(ship.groupId)) continue;
      const ft = ship.fleetTech;
      unlockedPoints += ft.ptGet + ft.ptUpgrade + ft.ptLevel;

      if (
        ft.addLevelAttr &&
        ft.addLevelValue &&
        (hullNum === null || ft.addLevelShipTypes?.includes(hullNum))
      ) {
        const label = FLEET_TECH_ATTR_MAP[Number(ft.addLevelAttr)]?.labelTw ?? ft.addLevelAttr;
        totals[label] = (totals[label] ?? 0) + ft.addLevelValue;
      }
    }

    return { unlockedPoints, totals };
  }, [ships, completedIds, targetHull]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            艦隊科技 Lv.120 屬性反查與進度追蹤
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            快速反查提供「航母裝填」「戰列命中」「炮擊 / 航空」的 120
            級科技船，勾選進度自動儲存在你的瀏覽器
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs text-zinc-400">
          <span>
            已勾選 <strong className="text-zinc-100">{completedIds.size}</strong> / {ships.length}{" "}
            艘
          </span>
          {completedIds.size > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 text-xs"
              onClick={() => {
                setCompletedIds(new Set());
                localStorage.removeItem(STORAGE_KEY);
              }}
            >
              清除進度
            </Button>
          ) : null}
        </div>
      </div>

      {/* Personal Unlocked Bonus Bar */}
      <div className="rounded-lg border border-zinc-800/90 bg-zinc-950/75 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-400">
            {targetHull
              ? `目前所選艦種（${HULL_TYPE_FALLBACK_MAP[Number(targetHull)]?.nameTw}）已勾選 Lv.120 累積屬性：`
              : "全部已勾選 Lv.120 累積科技屬性："}
          </div>
          <div className="font-mono text-xs text-amber-300">
            累積科技點 +{unlockedSummary.unlockedPoints}
          </div>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {Object.keys(unlockedSummary.totals).length === 0 ? (
            <span className="text-xs text-zinc-600">
              尚未勾選任何 120 級艦船，點擊下方卡片即可紀錄進度
            </span>
          ) : (
            Object.entries(unlockedSummary.totals).map(([label, val]) => (
              <Badge key={label} variant="gold" className="font-mono text-xs">
                {label} +{val}
              </Badge>
            ))
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-zinc-800/90 bg-zinc-950/80 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="搜尋船名..."
            className="pl-8 text-xs"
          />
        </div>

        <select
          aria-label="受益艦種"
          value={targetHull}
          onChange={(e) => setTargetHull(e.target.value)}
          className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200"
        >
          <option value="">全部受益艦種</option>
          {[1, 2, 3, 4, 5, 6, 7, 8, 18].map((code) => (
            <option key={code} value={code}>
              受益：{HULL_TYPE_FALLBACK_MAP[code]?.nameTw} (
              {HULL_TYPE_FALLBACK_MAP[code]?.shortCode})
            </option>
          ))}
        </select>

        <select
          aria-label="Lv.120 加成屬性"
          value={levelAttrFilter}
          onChange={(e) => setLevelAttrFilter(e.target.value)}
          className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200"
        >
          <option value="">全部 Lv.120 屬性</option>
          {Object.entries(FLEET_TECH_ATTR_MAP).map(([code, meta]) => (
            <option key={code} value={code}>
              Lv.120 加成：{meta.labelTw}
            </option>
          ))}
        </select>

        <label className="flex cursor-pointer items-center gap-2 px-1 text-xs text-zinc-300">
          <input
            type="checkbox"
            checked={onlyUnchecked}
            onChange={(e) => setOnlyUnchecked(e.target.checked)}
            className="h-3.5 w-3.5 accent-zinc-200"
          />
          僅顯示尚未練到 120 級
        </label>
      </div>

      {/* Results Grid */}
      <div className="text-xs text-zinc-500">符合條件共 {filtered.length} 艘艦船</div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.slice(0, 120).map((ship) => {
          const checked = completedIds.has(ship.groupId);
          const iconUrl = getAssetUrl(ship.iconPath);
          const rarityInfo = RARITY_MAP[ship.rarity];
          const ft = ship.fleetTech;
          const lvAttrLabel = ft.addLevelAttr
            ? (FLEET_TECH_ATTR_MAP[Number(ft.addLevelAttr)]?.labelTw ?? ft.addLevelAttr)
            : null;
          const lvHulls = (ft.addLevelShipTypes ?? [])
            .map((h) => HULL_TYPE_FALLBACK_MAP[h]?.shortCode ?? String(h))
            .join("/");

          return (
            <div
              key={ship.groupId}
              className={`flex items-center gap-3 rounded-lg border p-2.5 transition-colors ${
                checked
                  ? "border-emerald-500/40 bg-emerald-950/15"
                  : "border-zinc-800/85 bg-zinc-950/70 hover:border-zinc-700"
              }`}
            >
              <button
                type="button"
                aria-label={`標記 ${ship.name} 已滿 120 級`}
                onClick={() => toggleCompleted(ship.groupId)}
                className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded border transition-colors ${
                  checked
                    ? "border-emerald-400 bg-emerald-500 text-zinc-950"
                    : "border-zinc-700 bg-zinc-900 text-transparent hover:border-zinc-500"
                }`}
              >
                <Check className="h-3.5 w-3.5" />
              </button>

              <Link
                href={`/ships/${ship.groupId}`}
                className="h-12 w-12 shrink-0 overflow-hidden rounded border border-zinc-800 bg-zinc-900"
              >
                {iconUrl ? (
                  <img
                    src={iconUrl}
                    alt={ship.name}
                    width={48}
                    height={48}
                    className="h-12 w-12 object-cover"
                  />
                ) : null}
              </Link>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/ships/${ship.groupId}`}
                    className="truncate text-sm font-medium text-zinc-100 hover:underline"
                  >
                    {ship.name}
                  </Link>
                  <span
                    style={{ color: rarityInfo?.color }}
                    className="font-mono text-[10px] font-semibold"
                  >
                    {rarityInfo?.shortCode}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500">
                  {getNationalityName(ship.nationality)} · 科技點 +{ft.ptGet}/{ft.ptUpgrade}/
                  {ft.ptLevel}
                </div>
                {lvAttrLabel && ft.addLevelValue ? (
                  <div className="mt-1 flex items-center gap-1.5 text-[11px]">
                    <Badge variant="gold" className="font-mono text-[10px]">
                      Lv.120 {lvHulls} {lvAttrLabel} +{ft.addLevelValue}
                    </Badge>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
