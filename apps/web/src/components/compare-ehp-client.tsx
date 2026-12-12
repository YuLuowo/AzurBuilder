"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fetchShipDetail, fetchShipRankings, getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import {
  ARMOR_TYPE_MAP,
  ATTR_LABELS_TW,
  type AttrKey,
  HULL_TYPE_FALLBACK_MAP,
  INTIMACY_PRESETS,
  RARITY_MAP,
  type ShipDetailDto,
  type ShipListItem,
  type ShipRankingItem,
  calculateShipEhp,
  calculateShipStats,
  getNationalityName,
} from "@azurbuilder/core";
import { Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

interface Props {
  allShips: ShipListItem[];
  initialRankings: ShipRankingItem[];
}

const COMPARE_STAT_KEYS: AttrKey[] = [
  "durability",
  "cannon",
  "torpedo",
  "air",
  "antiaircraft",
  "reload",
  "hit",
  "dodge",
  "speed",
  "luck",
  "antisub",
];

const SORT_METRICS = [
  { key: "ehp", label: "有效耐久 eHP" },
  { key: "durability", label: "耐久" },
  { key: "cannon", label: "炮擊" },
  { key: "air", label: "航空" },
  { key: "torpedo", label: "雷擊" },
  { key: "antiaircraft", label: "防空" },
  { key: "reload", label: "裝填" },
  { key: "dodge", label: "機動" },
  { key: "hit", label: "命中" },
  { key: "antisub", label: "反潛" },
];

const HULL_FILTERS = [
  { code: "", label: "全部艦種" },
  { code: "1", label: "驅逐 DD" },
  { code: "2", label: "輕巡 CL" },
  { code: "3", label: "重巡 CA" },
  { code: "18", label: "超巡 CB" },
  { code: "5", label: "戰列 BB" },
  { code: "4", label: "戰巡 BC" },
  { code: "7", label: "航母 CV" },
  { code: "6", label: "輕母 CVL" },
  { code: "8", label: "潛艇 SS" },
];

export function CompareEhpClient({ allShips, initialRankings }: Props) {
  // === Tab 1: Comparator State ===
  const [selectedIds, setSelectedIds] = useState<number[]>([10706, 30701, 20501]);
  const [detailCache, setDetailCache] = useState<Record<number, ShipDetailDto>>({});
  const [level, setLevel] = useState(125);
  const [intimacyKey, setIntimacyKey] = useState("love");
  const [enemyHit, setEnemyHit] = useState(75);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);

  // === Tab 2: Rankings State ===
  const [rankings, setRankings] = useState<ShipRankingItem[]>(initialRankings);
  const [loadingRankings, setLoadingRankings] = useState(false);
  const [rankHull, setRankHull] = useState("");
  const [rankSort, setRankSort] = useState("ehp");
  const [rankEnemyHit, setRankEnemyHit] = useState(75);

  const intimacy = INTIMACY_PRESETS.find((p) => p.key === intimacyKey) ?? INTIMACY_PRESETS[3]!;

  // Hydrate selected ship details
  useEffect(() => {
    const missing = selectedIds.filter((id) => !detailCache[id]);
    if (missing.length === 0) return;

    void Promise.all(missing.map((id) => fetchShipDetail(id))).then((results) => {
      setDetailCache((prev) => {
        const next = { ...prev };
        for (const d of results) {
          if (d) next[d.groupId] = d;
        }
        return next;
      });
    });
  }, [selectedIds, detailCache]);

  const pickerMatches = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    const filtered = allShips.filter((s) => {
      if (selectedIds.includes(s.groupId)) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.englishName?.toLowerCase().includes(q) ?? false) ||
        String(s.indexId).includes(q)
      );
    });
    return filtered.slice(0, 24);
  }, [allShips, pickerQuery, selectedIds]);

  const comparedRows = useMemo(() => {
    return selectedIds
      .map((id) => {
        const detail = detailCache[id];
        if (!detail) return null;
        const maxVariant = detail.variants[detail.variants.length - 1];
        if (!maxVariant) return null;
        const stats = calculateShipStats({
          level,
          intimacyMultiplier: intimacy.multiplier,
          baseAttrs: maxVariant.baseAttrs,
          growthAttrs: maxVariant.growthAttrs,
          growthExtraAttrs: maxVariant.growthExtraAttrs,
          strengthenAttrs: maxVariant.strengthenAttrs,
        });
        const ehpInfo = calculateShipEhp({
          durability: stats.durability,
          dodge: stats.dodge,
          luck: stats.luck,
          enemyHit,
        });
        return { detail, maxVariant, stats, ehpInfo };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [selectedIds, detailCache, level, intimacy.multiplier, enemyHit]);

  const loadRankings = async (nextHull: string, nextSort: string, nextEnemyHit: number) => {
    setLoadingRankings(true);
    const qs = new URLSearchParams({
      sort: nextSort,
      level: "125",
      intimacy: "love",
      enemyHit: String(nextEnemyHit),
      limit: "50",
    });
    if (nextHull) qs.set("hullType", nextHull);
    const rows = await fetchShipRankings(qs);
    setRankings(rows);
    setLoadingRankings(false);
  };

  const maxRankValue = useMemo(() => {
    if (rankings.length === 0) return 1;
    const first = rankings[0]!;
    if (rankSort === "ehp") return Math.max(1, first.ehp);
    return Math.max(1, first.stats[rankSort as AttrKey] ?? 1);
  }, [rankings, rankSort]);

  return (
    <Tabs defaultValue="compare" className="space-y-6">
      <TabsList className="bg-zinc-900/90">
        <TabsTrigger value="compare">艦船並排比較器（最多 4 艘）</TabsTrigger>
        <TabsTrigger value="rankings">艦種屬性與 eHP 排行榜</TabsTrigger>
      </TabsList>

      {/* TAB 1: SIDE-BY-SIDE COMPARATOR */}
      <TabsContent value="compare" className="space-y-5">
        <Card className="border-zinc-800 bg-zinc-900/60">
          <CardContent className="grid gap-4 p-4 sm:grid-cols-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">比較等級</span>
                <span className="font-mono font-semibold text-zinc-100">Lv.{level}</span>
              </div>
              <Slider
                min={1}
                max={125}
                step={1}
                value={[level]}
                onValueChange={(v) => setLevel(v[0] ?? 125)}
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs text-zinc-400">好感度倍率</div>
              <div className="flex flex-wrap gap-1">
                {INTIMACY_PRESETS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setIntimacyKey(p.key)}
                    className={`rounded border px-2 py-0.5 text-[11px] transition-colors ${
                      intimacyKey === p.key
                        ? "border-zinc-400 bg-zinc-100 font-medium text-zinc-950"
                        : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-600"
                    }`}
                  >
                    {p.label.replace(/\s*\([^)]*\)$/, "")}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400">敵方命中基準（eHP 用）</span>
                <span className="font-mono font-semibold text-zinc-100">{enemyHit}</span>
              </div>
              <Slider
                min={30}
                max={150}
                step={5}
                value={[enemyHit]}
                onValueChange={(v) => setEnemyHit(v[0] ?? 75)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Add Ship Bar */}
        <div className="flex flex-wrap items-center gap-2">
          {selectedIds.length < 4 && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setPickerOpen((o) => !o)}
            >
              <Plus className="h-3.5 w-3.5" />
              新增比較艦船（{selectedIds.length}/4）
            </Button>
          )}
          <span className="text-xs text-zinc-500">
            綠字標示該列最高數值，方便快速判斷主坦承傷與輸出優勢。
          </span>
        </div>

        {pickerOpen && selectedIds.length < 4 && (
          <Card className="border-zinc-700 bg-zinc-900/90">
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-zinc-500" />
                <Input
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="輸入繁中船名、英文代號或圖鑑編號..."
                  className="h-8 bg-zinc-950 text-xs"
                  autoFocus
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPickerOpen(false)}
                >
                  關閉
                </Button>
              </div>
              <div className="grid max-h-60 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-4 lg:grid-cols-6">
                {pickerMatches.map((ship) => {
                  const icon = getAssetUrl(ship.iconPath);
                  return (
                    <button
                      key={ship.groupId}
                      type="button"
                      onClick={() => {
                        setSelectedIds((prev) => [...prev, ship.groupId]);
                        setPickerQuery("");
                        if (selectedIds.length + 1 >= 4) setPickerOpen(false);
                      }}
                      className="flex items-center gap-2 rounded border border-zinc-800 bg-zinc-950/70 p-1.5 text-left transition-colors hover:border-zinc-500"
                    >
                      <div
                        className={`h-8 w-8 shrink-0 overflow-hidden rounded bg-zinc-900 ${getRarityFrameClass(ship.rarity)}`}
                      >
                        {icon && (
                          <img src={icon} alt={ship.name} className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div
                          className={`truncate text-xs font-medium ${getRarityTextClass(ship.rarity)}`}
                        >
                          {ship.name}
                        </div>
                        <div className="text-[10px] text-zinc-500">
                          {HULL_TYPE_FALLBACK_MAP[ship.hullType]?.shortCode}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Comparison Table */}
        <Card className="overflow-hidden border-zinc-800 bg-zinc-900/50">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-800 bg-zinc-950/70">
                  <th className="w-36 px-4 py-3 text-left text-xs font-medium text-zinc-400">
                    屬性項目
                  </th>
                  {comparedRows.map(({ detail }) => {
                    const icon = getAssetUrl(detail.iconPath);
                    return (
                      <th key={detail.groupId} className="px-4 py-3 text-left align-top">
                        <div className="flex items-start justify-between gap-2">
                          <Link
                            href={`/ships/${detail.groupId}`}
                            className="flex items-center gap-2.5 hover:opacity-90"
                          >
                            <div
                              className={`h-11 w-11 shrink-0 overflow-hidden rounded-md bg-zinc-950 ${getRarityFrameClass(detail.rarity)}`}
                            >
                              {icon && (
                                <img
                                  src={icon}
                                  alt={detail.name}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div
                                className={`truncate text-sm font-semibold ${getRarityTextClass(detail.rarity)}`}
                              >
                                {detail.name}
                              </div>
                              <div className="text-[11px] font-normal text-zinc-400">
                                {getNationalityName(detail.nationality)} ·{" "}
                                {HULL_TYPE_FALLBACK_MAP[detail.hullType]?.nameTw} ·{" "}
                                {ARMOR_TYPE_MAP[detail.armorType]?.shortCode}
                              </div>
                            </div>
                          </Link>
                          {selectedIds.length > 1 && (
                            <button
                              type="button"
                              aria-label={`移除 ${detail.name}`}
                              onClick={() =>
                                setSelectedIds((prev) => prev.filter((id) => id !== detail.groupId))
                              }
                              className="rounded p-1 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {/* eHP Highlight Row */}
                <tr className="bg-amber-500/5">
                  <td className="px-4 py-2.5 text-xs font-semibold text-amber-300">有效耐久 eHP</td>
                  {comparedRows.map(({ detail, ehpInfo }) => {
                    const maxEhp = Math.max(...comparedRows.map((r) => r.ehpInfo.ehp));
                    const isBest = comparedRows.length > 1 && ehpInfo.ehp === maxEhp;
                    return (
                      <td key={detail.groupId} className="px-4 py-2.5 font-mono">
                        <span
                          className={`text-sm font-bold ${isBest ? "text-emerald-400" : "text-zinc-100"}`}
                        >
                          {ehpInfo.ehp.toLocaleString()}
                        </span>
                        <span className="ml-1.5 text-[11px] text-zinc-500">
                          (閃避 {ehpInfo.evasionRatePct}%)
                        </span>
                      </td>
                    );
                  })}
                </tr>

                {/* Oil Cost Row */}
                <tr>
                  <td className="px-4 py-2 text-xs text-zinc-400">滿破油耗</td>
                  {comparedRows.map(({ detail, maxVariant }) => (
                    <td key={detail.groupId} className="px-4 py-2 font-mono text-xs text-zinc-300">
                      {maxVariant.oilAtEnd} 油
                    </td>
                  ))}
                </tr>

                {/* Standard 11 Stats */}
                {COMPARE_STAT_KEYS.map((key) => {
                  const maxVal = Math.max(...comparedRows.map((r) => r.stats[key] ?? 0));
                  return (
                    <tr key={key} className="hover:bg-zinc-900/70">
                      <td className="px-4 py-2 text-xs text-zinc-400">{ATTR_LABELS_TW[key]}</td>
                      {comparedRows.map(({ detail, stats }) => {
                        const val = stats[key] ?? 0;
                        const isBest = comparedRows.length > 1 && val === maxVal && maxVal > 0;
                        return (
                          <td
                            key={detail.groupId}
                            className={`px-4 py-2 font-mono text-xs ${
                              isBest ? "font-bold text-emerald-400" : "text-zinc-200"
                            }`}
                          >
                            {val.toLocaleString()}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}

                {/* Weapon Efficiency Row */}
                <tr>
                  <td className="px-4 py-2.5 text-xs text-zinc-400">武器效率（槽1/2/3）</td>
                  {comparedRows.map(({ detail, maxVariant }) => (
                    <td
                      key={detail.groupId}
                      className="px-4 py-2.5 font-mono text-xs text-amber-200"
                    >
                      {maxVariant.equipSlots
                        .slice(0, 3)
                        .map((s) => `${Math.round(s.efficiency * 100)}%`)
                        .join(" / ")}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
      </TabsContent>

      {/* TAB 2: HULL-TYPE STAT & eHP LEADERBOARD */}
      <TabsContent value="rankings" className="space-y-5">
        <Card className="border-zinc-800 bg-zinc-900/60">
          <CardContent className="space-y-4 p-4">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-zinc-500">排行指標</span>
              {SORT_METRICS.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setRankSort(m.key);
                    void loadRankings(rankHull, m.key, rankEnemyHit);
                  }}
                  className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                    rankSort === m.key
                      ? "border-zinc-400 bg-zinc-100 font-medium text-zinc-950"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-600"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-zinc-500">艦種篩選</span>
              {HULL_FILTERS.map((h) => (
                <button
                  key={h.code || "all"}
                  type="button"
                  onClick={() => {
                    setRankHull(h.code);
                    void loadRankings(h.code, rankSort, rankEnemyHit);
                  }}
                  className={`rounded-md border px-2 py-0.5 text-xs transition-colors ${
                    rankHull === h.code
                      ? "border-zinc-400 bg-zinc-200 font-medium text-zinc-950"
                      : "border-zinc-800 bg-zinc-950/60 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200"
                  }`}
                >
                  {h.label}
                </button>
              ))}
            </div>

            {rankSort === "ehp" && (
              <div className="flex max-w-md items-center gap-3 text-xs">
                <span className="shrink-0 text-zinc-400">敵方命中基準</span>
                <Slider
                  min={30}
                  max={150}
                  step={5}
                  value={[rankEnemyHit]}
                  onValueChange={(v) => setRankEnemyHit(v[0] ?? 75)}
                  onValueCommit={(v) => void loadRankings(rankHull, rankSort, v[0] ?? 75)}
                />
                <span className="w-8 font-mono font-semibold text-zinc-100">{rankEnemyHit}</span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-zinc-800 bg-zinc-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-zinc-300">
              Lv.125 好感「愛」滿強化 Top {rankings.length} 排行（依{" "}
              {SORT_METRICS.find((m) => m.key === rankSort)?.label}）
            </CardTitle>
          </CardHeader>
          <CardContent className={`space-y-2 ${loadingRankings ? "opacity-50" : ""}`}>
            {rankings.map((row, idx) => {
              const icon = getAssetUrl(row.iconPath);
              const val = rankSort === "ehp" ? row.ehp : (row.stats[rankSort as AttrKey] ?? 0);
              const pct = Math.max(4, Math.round((val / maxRankValue) * 100));
              return (
                <Link
                  key={row.groupId}
                  href={`/ships/${row.groupId}`}
                  className="flex items-center gap-3 rounded-md border border-zinc-800/70 bg-zinc-950/50 px-3 py-2 transition-colors hover:border-zinc-600"
                >
                  <span
                    className={`w-7 text-center font-mono text-xs font-bold ${
                      idx === 0
                        ? "text-amber-300"
                        : idx === 1
                          ? "text-zinc-200"
                          : idx === 2
                            ? "text-amber-600"
                            : "text-zinc-500"
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div
                    className={`h-10 w-10 shrink-0 overflow-hidden rounded bg-zinc-900 ${getRarityFrameClass(row.rarity)}`}
                  >
                    {icon && (
                      <img
                        src={icon}
                        alt={row.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-sm font-semibold ${getRarityTextClass(row.rarity)}`}>
                        {row.name}
                      </span>
                      <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                        {HULL_TYPE_FALLBACK_MAP[row.hullType]?.shortCode}
                      </Badge>
                      <span className="text-[11px] text-zinc-500">
                        {ARMOR_TYPE_MAP[row.armorType]?.shortCode} ·{" "}
                        {RARITY_MAP[row.rarity]?.shortCode}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-500 to-amber-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono">
                    <div className="text-sm font-bold text-zinc-100">{val.toLocaleString()}</div>
                    <div className="text-[10px] text-zinc-500">
                      HP {row.stats.durability} · 閃避 {row.evasionRatePct}%
                    </div>
                  </div>
                </Link>
              );
            })}
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
