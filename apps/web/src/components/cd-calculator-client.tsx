"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { fetchAllShipsCompact, fetchEquipments, fetchShipDetail, getAssetUrl } from "@/lib/api";
import {
  type EquipmentListItem,
  HULL_TYPE_FALLBACK_MAP,
  INTIMACY_PRESETS,
  type ShipDetailDto,
  type ShipListItem,
  calculateAirstrikeCooldown,
  calculateShipStats,
  calculateWeaponCooldown,
} from "@azurbuilder/core";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

interface CdRowConfig {
  id: string;
  mode: "airstrike" | "gun";
  shipGroupId: number | null;
  level: number;
  intimacy: string;
  techReloadBonus: number;
  reloadBuffPct: number;
  cdReductionPct: number;
  firstStrikeReductionPct: number;
  /** 艦載機 3 槽或主炮 1 槽的基準射速與機數 */
  slotEquips: Array<{
    equipGroupId: number | null;
    baseReloadSec: number;
    count: number;
    name: string;
  }>;
}

const DEFAULT_ROW: CdRowConfig = {
  id: "row-1",
  mode: "airstrike",
  shipGroupId: 10706, // 企業
  level: 125,
  intimacy: "love",
  techReloadBonus: 20,
  reloadBuffPct: 0,
  cdReductionPct: 0,
  firstStrikeReductionPct: 0,
  slotEquips: [
    { equipGroupId: null, baseReloadSec: 10.9, count: 3, name: "自訂戰機 (10.9s)" },
    { equipGroupId: null, baseReloadSec: 11.88, count: 3, name: "自訂轟炸機 (11.88s)" },
    { equipGroupId: null, baseReloadSec: 11.37, count: 2, name: "自訂魚雷機 (11.37s)" },
  ],
};

const ROW_COLORS = ["#f59e0b", "#38bdf8", "#a855f7"];

function decodeCdPreset(encoded: string | null | undefined): CdRowConfig[] | null {
  if (!encoded) return null;
  try {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(base64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Array<{
      id?: string;
      mode?: "airstrike" | "gun";
      shipGroupId?: number | null;
      level?: number;
      intimacy?: string;
      slotEquips?: Array<{
        equipGroupId?: number | null;
        baseReloadSec?: number;
        count?: number;
        name?: string;
      }>;
    }>;
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.slice(0, 3).map((item, idx) => ({
      id: item.id || `preset-${idx + 1}`,
      mode: item.mode === "gun" ? "gun" : "airstrike",
      shipGroupId: typeof item.shipGroupId === "number" ? item.shipGroupId : null,
      level: typeof item.level === "number" ? Math.max(1, Math.min(125, item.level)) : 125,
      intimacy: typeof item.intimacy === "string" ? item.intimacy : "love",
      techReloadBonus: 20,
      reloadBuffPct: 0,
      cdReductionPct: 0,
      firstStrikeReductionPct: 0,
      slotEquips:
        Array.isArray(item.slotEquips) && item.slotEquips.length > 0
          ? item.slotEquips.map((s, sIdx) => ({
              equipGroupId: typeof s.equipGroupId === "number" ? s.equipGroupId : null,
              baseReloadSec:
                typeof s.baseReloadSec === "number" && s.baseReloadSec > 0 ? s.baseReloadSec : 11.2,
              count: typeof s.count === "number" && s.count > 0 ? s.count : 1,
              name: typeof s.name === "string" && s.name ? s.name : `武器槽 ${sIdx + 1}`,
            }))
          : DEFAULT_ROW.slotEquips,
    }));
  } catch {
    return null;
  }
}

export function CdCalculatorClient({ initialPreset }: { initialPreset?: string | null }) {
  const [rows, setRows] = useState<CdRowConfig[]>(
    () => decodeCdPreset(initialPreset) ?? [DEFAULT_ROW],
  );
  const [helenaSgRadar, setHelenaSgRadar] = useState(false);

  const [backlineShips, setBacklineShips] = useState<ShipListItem[]>([]);
  const [shipDetails, setShipDetails] = useState<Record<number, ShipDetailDto>>({});
  const [planes, setPlanes] = useState<EquipmentListItem[]>([]);
  const [bbGuns, setBbGuns] = useState<EquipmentListItem[]>([]);

  // Initial load of ALL backline ships + planes + BB guns
  useEffect(() => {
    void Promise.all([
      fetchAllShipsCompact(),
      fetchEquipments(
        new URLSearchParams({ types: "7,8,9", sort: "rarity", order: "desc", pageSize: "100" }),
      ),
      fetchEquipments(
        new URLSearchParams({ types: "4", sort: "rarity", order: "desc", pageSize: "100" }),
      ),
    ]).then(([allShipsList, planesRes, gunsRes]) => {
      const mainShips = allShipsList
        .filter((s) => {
          const hull = HULL_TYPE_FALLBACK_MAP[s.hullType];
          return hull?.teamType === "main";
        })
        .sort((a, b) => b.rarity - a.rarity || a.indexId - b.indexId);
      setBacklineShips(mainShips);
      setPlanes((planesRes?.items ?? []).filter((e) => (e.baseReloadSec ?? 0) > 0));
      setBbGuns((gunsRes?.items ?? []).filter((e) => (e.baseReloadSec ?? 0) > 0));
    });
  }, []);

  // Hydrate selected ship details
  useEffect(() => {
    const missing = Array.from(
      new Set(
        rows
          .map((r) => r.shipGroupId)
          .filter((id): id is number => id !== null && !shipDetails[id]),
      ),
    );
    if (missing.length === 0) return;

    void Promise.all(missing.map((id) => fetchShipDetail(id))).then((results) => {
      setShipDetails((prev) => {
        const next = { ...prev };
        for (const d of results) {
          if (d) next[d.groupId] = d;
        }
        return next;
      });
    });
  }, [rows, shipDetails]);

  const computedRows = useMemo(() => {
    return rows.map((row, idx) => {
      const detail = row.shipGroupId ? shipDetails[row.shipGroupId] : undefined;
      const maxVariant = detail?.variants[detail.variants.length - 1];
      const intimacy = INTIMACY_PRESETS.find((p) => p.key === row.intimacy) ?? INTIMACY_PRESETS[3]!;

      let baseShipReload = 130;
      if (maxVariant) {
        const stats = calculateShipStats({
          level: row.level,
          intimacyMultiplier: intimacy.multiplier,
          baseAttrs: maxVariant.baseAttrs,
          growthAttrs: maxVariant.growthAttrs,
          growthExtraAttrs: maxVariant.growthExtraAttrs,
          strengthenAttrs: maxVariant.strengthenAttrs,
        });
        baseShipReload = stats.reload;
      }

      const finalReload = baseShipReload + row.techReloadBonus;

      if (row.mode === "gun") {
        const mainGun = row.slotEquips[0];
        const loopCd = calculateWeaponCooldown({
          baseReloadSec: mainGun?.baseReloadSec ?? 22,
          shipReload: finalReload,
          reloadBuffPct: row.reloadBuffPct,
          cdReductionPct: row.cdReductionPct,
        });
        const firstCd = Number(
          (loopCd * Math.max(0, 1 - row.firstStrikeReductionPct / 100)).toFixed(2),
        );
        const strikeTimes: number[] = [];
        if (loopCd > 0) {
          let t = firstCd > 0 ? firstCd : loopCd;
          while (t <= 65 && strikeTimes.length < 6) {
            strikeTimes.push(Number(t.toFixed(2)));
            t += loopCd;
          }
        }
        return {
          row,
          color: ROW_COLORS[idx % ROW_COLORS.length]!,
          detail,
          finalReload,
          firstCdSec: firstCd,
          loopCdSec: loopCd,
          strikeTimes,
        };
      }

      const airResult = calculateAirstrikeCooldown({
        planes: row.slotEquips.map((s) => ({ baseReloadSec: s.baseReloadSec, count: s.count })),
        shipReload: finalReload,
        reloadBuffPct: row.reloadBuffPct,
        cdReductionPct: row.cdReductionPct,
        firstStrikeReductionPct: row.firstStrikeReductionPct,
      });

      return {
        row,
        color: ROW_COLORS[idx % ROW_COLORS.length]!,
        detail,
        finalReload,
        ...airResult,
      };
    });
  }, [rows, shipDetails]);

  // Helena radar windows (20s-30s, 40s-50s, 60s-65s; SG Radar: 16s-26s, 36s-46s, 56s-65s)
  const helenaWindows = helenaSgRadar
    ? [
        { start: 16, end: 26 },
        { start: 36, end: 46 },
        { start: 56, end: 65 },
      ]
    : [
        { start: 20, end: 30 },
        { start: 40, end: 50 },
        { start: 60, end: 65 },
      ];

  const updateRow = (id: string, patch: Partial<CdRowConfig>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const addRow = () => {
    if (rows.length >= 3) return;
    setRows((prev) => [
      ...prev,
      {
        ...DEFAULT_ROW,
        id: `row-${Date.now()}`,
        mode: "gun",
        shipGroupId: backlineShips.find((s) => s.hullType === 5)?.groupId ?? null,
        slotEquips: [
          {
            equipGroupId: bbGuns[0]?.groupId ?? null,
            baseReloadSec: bbGuns[0]?.baseReloadSec ?? 22.0,
            count: 1,
            name: bbGuns[0]?.name ?? "戰列主炮 (22.0s)",
          },
        ],
      },
    ]);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            主炮 / 空襲 CD 調速計算機
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            採用台服實測武器射速與官方裝填公式，同步對照 3 艘後排主力與海倫娜雷達掃描增傷窗口
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
            <input
              type="checkbox"
              checked={helenaSgRadar}
              onChange={(e) => setHelenaSgRadar(e.target.checked)}
              className="h-3.5 w-3.5 accent-sky-400"
            />
            海倫娜攜帶 SG 雷達（16s 軸）
          </label>
          <Button type="button" size="sm" disabled={rows.length >= 3} onClick={addRow}>
            <Plus className="h-3.5 w-3.5" />
            新增對照後排（{rows.length}/3）
          </Button>
        </div>
      </div>

      {/* 0s - 65s Visual Helena Sync Timeline */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>0s – 65s 出手時間軸（含海倫娜雷達增傷區間）</CardTitle>
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-sky-500/30 border border-sky-400/50" />
                海倫娜雷達 ({helenaSgRadar ? "16s/36s/56s" : "20s/40s/60s"})
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="relative rounded-md border border-zinc-800 bg-[#0c0c0f] p-4">
            {/* Time ruler */}
            <div className="relative mb-3 flex justify-between font-mono text-[10px] text-zinc-500">
              {[0, 10, 20, 30, 40, 50, 60].map((sec) => (
                <span key={sec}>{sec}s</span>
              ))}
            </div>

            <div className="relative space-y-3">
              {/* Helena radar vertical bands */}
              <div className="pointer-events-none absolute inset-0">
                {helenaWindows.map((w) => (
                  <div
                    key={w.start}
                    style={{
                      left: `${(w.start / 65) * 100}%`,
                      width: `${((w.end - w.start) / 65) * 100}%`,
                    }}
                    className="absolute bottom-0 top-0 rounded-xs border-x border-sky-500/30 bg-sky-500/10"
                  />
                ))}
              </div>

              {computedRows.map((item, idx) => (
                <div key={item.row.id} className="relative z-10 flex items-center gap-3">
                  <div className="w-24 shrink-0 truncate text-xs font-medium text-zinc-200">
                    <span
                      style={{ backgroundColor: item.color }}
                      className="mr-1.5 inline-block h-2 w-2 rounded-full"
                    />
                    {item.detail?.name ?? `主力 ${idx + 1}`}
                  </div>
                  <div className="relative h-7 flex-1 rounded bg-zinc-900/70">
                    {item.strikeTimes.map((t) => (
                      <div
                        key={`timeline-${item.row.id}-${t}`}
                        style={{
                          left: `${Math.min(98, (t / 65) * 100)}%`,
                          borderColor: item.color,
                          color: item.color,
                        }}
                        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded border bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] font-semibold shadow"
                      >
                        {t}s
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Ship Configuration Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {computedRows.map((item, rowIdx) => {
          const { row, detail, color, finalReload, firstCdSec, loopCdSec } = item;
          const iconUrl = getAssetUrl(detail?.iconPath);

          return (
            <Card key={row.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      style={{ backgroundColor: color }}
                      className="h-3 w-3 shrink-0 rounded-full"
                    />
                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={detail?.name ?? ""}
                        width={36}
                        height={36}
                        className="h-9 w-9 rounded border border-zinc-700 object-cover"
                      />
                    ) : null}
                    <div>
                      <CardTitle>{detail?.name ?? `後排主力 #${rowIdx + 1}`}</CardTitle>
                      <div className="font-mono text-[11px] text-zinc-400">
                        裝填 {finalReload} · 首輪 {firstCdSec}s / 循環 {loopCdSec}s
                      </div>
                    </div>
                  </div>
                  {rows.length > 1 ? (
                    <button
                      type="button"
                      onClick={() => setRows((prev) => prev.filter((r) => r.id !== row.id))}
                      className="cursor-pointer rounded p-1 text-zinc-500 hover:text-zinc-200"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </CardHeader>

              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <span className="text-[11px] text-zinc-500">計算模式</span>
                    <select
                      value={row.mode}
                      onChange={(e) => {
                        const mode = e.target.value as "airstrike" | "gun";
                        updateRow(row.id, {
                          mode,
                          slotEquips:
                            mode === "airstrike"
                              ? [
                                  {
                                    equipGroupId: null,
                                    baseReloadSec: 10.9,
                                    count: 3,
                                    name: "槽1",
                                  },
                                  {
                                    equipGroupId: null,
                                    baseReloadSec: 11.88,
                                    count: 3,
                                    name: "槽2",
                                  },
                                  {
                                    equipGroupId: null,
                                    baseReloadSec: 11.37,
                                    count: 2,
                                    name: "槽3",
                                  },
                                ]
                              : [
                                  {
                                    equipGroupId: bbGuns[0]?.groupId ?? null,
                                    baseReloadSec: bbGuns[0]?.baseReloadSec ?? 22,
                                    count: 1,
                                    name: bbGuns[0]?.name ?? "主炮",
                                  },
                                ],
                        });
                      }}
                      className="mt-1 h-8 w-full rounded border border-zinc-800 bg-zinc-950 px-2 text-xs text-zinc-200"
                    >
                      <option value="airstrike">航母空襲 CD</option>
                      <option value="gun">戰列主炮 CD</option>
                    </select>
                  </div>

                  <div>
                    <span className="text-[11px] text-zinc-500">選擇艦船</span>
                    <select
                      key={`ship-select-${row.id}-${backlineShips.length}`}
                      value={row.shipGroupId !== null ? String(row.shipGroupId) : ""}
                      onChange={(e) =>
                        updateRow(row.id, {
                          shipGroupId: e.target.value ? Number(e.target.value) : null,
                        })
                      }
                      className="mt-1 h-8 w-full rounded border border-zinc-800 bg-zinc-950 px-2 text-xs text-zinc-200"
                    >
                      <option value="">自訂（預設裝填 130）</option>
                      {row.shipGroupId !== null &&
                        item.detail &&
                        !backlineShips.some((s) => s.groupId === row.shipGroupId) && (
                          <option value={String(row.shipGroupId)}>
                            {item.detail.name} (
                            {HULL_TYPE_FALLBACK_MAP[item.detail.hullType]?.shortCode})
                          </option>
                        )}
                      {backlineShips.map((s) => (
                        <option key={s.groupId} value={String(s.groupId)}>
                          {s.name} ({HULL_TYPE_FALLBACK_MAP[s.hullType]?.shortCode})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[11px] text-zinc-500">等級</span>
                    <Input
                      type="number"
                      min={1}
                      max={125}
                      value={row.level}
                      onChange={(e) => updateRow(row.id, { level: Number(e.target.value) || 125 })}
                      className="mt-1 h-8 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500">科技+貓裝填</span>
                    <Input
                      type="number"
                      min={0}
                      max={150}
                      value={row.techReloadBonus}
                      onChange={(e) =>
                        updateRow(row.id, { techReloadBonus: Number(e.target.value) || 0 })
                      }
                      className="mt-1 h-8 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500">好感度</span>
                    <select
                      value={row.intimacy}
                      onChange={(e) => updateRow(row.id, { intimacy: e.target.value })}
                      className="mt-1 h-8 w-full rounded border border-zinc-800 bg-zinc-950 px-1.5 text-[11px] text-zinc-200"
                    >
                      {INTIMACY_PRESETS.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label.replace(/\s*\([^)]*\)$/, "")}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <span className="text-[11px] text-zinc-500">裝填 Buff %</span>
                    <Input
                      type="number"
                      value={row.reloadBuffPct}
                      onChange={(e) =>
                        updateRow(row.id, { reloadBuffPct: Number(e.target.value) || 0 })
                      }
                      className="mt-1 h-8 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500">冷卻縮短 %</span>
                    <Input
                      type="number"
                      value={row.cdReductionPct}
                      onChange={(e) =>
                        updateRow(row.id, { cdReductionPct: Number(e.target.value) || 0 })
                      }
                      className="mt-1 h-8 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-500">首輪縮短 %</span>
                    <Input
                      type="number"
                      value={row.firstStrikeReductionPct}
                      onChange={(e) =>
                        updateRow(row.id, { firstStrikeReductionPct: Number(e.target.value) || 0 })
                      }
                      className="mt-1 h-8 font-mono text-xs"
                    />
                  </div>
                </div>

                {/* Quick beacon toggle */}
                {row.mode === "airstrike" ? (
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        updateRow(row.id, { cdReductionPct: row.cdReductionPct === 4 ? 0 : 4 })
                      }
                      className={`cursor-pointer rounded border px-2 py-0.5 text-[11px] ${
                        row.cdReductionPct === 4
                          ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400"
                      }`}
                    >
                      歸航信標 (-4% CD)
                    </button>
                  </div>
                ) : null}

                {/* Weapon / Plane Loadout Selectors */}
                <div className="space-y-2 border-t border-zinc-800/80 pt-3">
                  <div className="text-[11px] font-medium text-zinc-400">
                    {row.mode === "airstrike" ? "艦載機槽位（實測台服基準射速）" : "戰列主炮選擇"}
                  </div>
                  {row.slotEquips.map((slot, sIdx) => {
                    const list = row.mode === "airstrike" ? planes : bbGuns;
                    return (
                      <div
                        key={`slot-${row.id}-${slot.name}`}
                        className="flex items-center gap-1.5"
                      >
                        <select
                          key={`equip-select-${row.id}-${sIdx}-${list.length}`}
                          value={slot.equipGroupId !== null ? String(slot.equipGroupId) : ""}
                          onChange={(e) => {
                            const selected = list.find(
                              (eq) => eq.groupId === Number(e.target.value),
                            );
                            const nextSlots = [...row.slotEquips];
                            nextSlots[sIdx] = {
                              ...slot,
                              equipGroupId: selected?.groupId ?? null,
                              baseReloadSec: selected?.baseReloadSec ?? slot.baseReloadSec,
                              name: selected?.name ?? slot.name,
                            };
                            updateRow(row.id, { slotEquips: nextSlots });
                          }}
                          className="h-8 min-w-0 flex-1 rounded border border-zinc-800 bg-zinc-950 px-2 text-[11px] text-zinc-200"
                        >
                          <option value="">自訂基準射速</option>
                          {slot.equipGroupId !== null &&
                            !list.some((eq) => eq.groupId === slot.equipGroupId) && (
                              <option value={String(slot.equipGroupId)}>
                                {slot.name} ({slot.baseReloadSec}s)
                              </option>
                            )}
                          {list.map((eq) => (
                            <option key={eq.groupId} value={String(eq.groupId)}>
                              {eq.name} ({eq.baseReloadSec}s)
                            </option>
                          ))}
                        </select>

                        <Input
                          type="number"
                          step="0.01"
                          value={slot.baseReloadSec}
                          onChange={(e) => {
                            const nextSlots = [...row.slotEquips];
                            nextSlots[sIdx] = {
                              ...slot,
                              baseReloadSec: Number(e.target.value) || 0,
                            };
                            updateRow(row.id, { slotEquips: nextSlots });
                          }}
                          className="h-8 w-20 font-mono text-[11px]"
                          title="基準射速 (秒)"
                        />

                        {row.mode === "airstrike" ? (
                          <Input
                            type="number"
                            min={1}
                            max={6}
                            value={slot.count}
                            onChange={(e) => {
                              const nextSlots = [...row.slotEquips];
                              nextSlots[sIdx] = {
                                ...slot,
                                count: Math.max(1, Number(e.target.value) || 1),
                              };
                              updateRow(row.id, { slotEquips: nextSlots });
                            }}
                            className="h-8 w-12 font-mono text-[11px]"
                            title="機數"
                          />
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                {/* Output badge */}
                <div className="flex items-center justify-between rounded-md border border-zinc-800 bg-zinc-900/50 px-3 py-2">
                  <span className="text-zinc-400">各波出手時間</span>
                  <div className="flex flex-wrap gap-1">
                    {item.strikeTimes.slice(0, 4).map((t) => (
                      <Badge key={`badge-${item.row.id}-${t}`} variant="gold" className="font-mono">
                        {t}s
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
