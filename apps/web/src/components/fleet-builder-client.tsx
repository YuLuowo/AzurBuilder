"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createFleetShare,
  fetchEquipments,
  fetchShipDetail,
  fetchShips,
  fetchSpweapons,
  getAssetUrl,
} from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import {
  ATTR_LABELS_TW,
  type AttrKey,
  EQUIP_TYPE_FALLBACK_MAP,
  type EquipmentListItem,
  type FleetPayload,
  type FleetShareDto,
  type FleetSlotConfig,
  HULL_TYPE_FALLBACK_MAP,
  INTIMACY_PRESETS,
  RARITY_MAP,
  type ShipDetailDto,
  type ShipListItem,
  type SpweaponDto,
  calculateShipStats,
  getNationalityName,
} from "@azurbuilder/core";
import { Check, Copy, Link2, Plus, Search, Share2, Timer, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

type FleetSection = "main" | "vanguard" | "submarine";

const SECTION_META: Record<
  FleetSection,
  { title: string; slotNames: [string, string, string]; teamType: string }
> = {
  main: {
    title: "主力艦隊（後排）",
    slotNames: ["旗艦", "主力 2", "主力 3"],
    teamType: "main",
  },
  vanguard: {
    title: "先鋒艦隊（前排）",
    slotNames: ["領艦（承傷位）", "先鋒 2", "先鋒 3"],
    teamType: "vanguard",
  },
  submarine: {
    title: "潛艇艦隊（選配）",
    slotNames: ["潛艇旗艦", "潛艇 2", "潛艇 3"],
    teamType: "submarine",
  },
};

const EMPTY_PAYLOAD: FleetPayload = {
  main: [null, null, null],
  vanguard: [null, null, null],
  submarine: [null, null, null],
};

function encodePayloadToUrl(title: string, description: string, payload: FleetPayload): string {
  const json = JSON.stringify({ t: title, d: description, p: payload });
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodePayloadFromUrl(encoded: string): {
  title: string;
  description: string;
  payload: FleetPayload;
} | null {
  try {
    const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(base64);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      t?: string;
      d?: string;
      p?: FleetPayload;
    };
    if (!parsed.p || !Array.isArray(parsed.p.main) || !Array.isArray(parsed.p.vanguard)) {
      return null;
    }
    return {
      title: parsed.t ?? "分享艦隊配置",
      description: parsed.d ?? "",
      payload: {
        main: [parsed.p.main[0] ?? null, parsed.p.main[1] ?? null, parsed.p.main[2] ?? null],
        vanguard: [
          parsed.p.vanguard[0] ?? null,
          parsed.p.vanguard[1] ?? null,
          parsed.p.vanguard[2] ?? null,
        ],
        submarine: [
          parsed.p.submarine?.[0] ?? null,
          parsed.p.submarine?.[1] ?? null,
          parsed.p.submarine?.[2] ?? null,
        ],
      },
    };
  } catch {
    return null;
  }
}

interface Props {
  initialShare?: FleetShareDto | null;
  initialEncoded?: string | null;
  initialShipDetails?: Record<number, ShipDetailDto>;
  initialEquipCache?: Record<number, EquipmentListItem>;
  readOnly?: boolean;
}

export function FleetBuilderClient({
  initialShare,
  initialEncoded,
  initialShipDetails,
  initialEquipCache,
  readOnly = false,
}: Props) {
  const decodedInitial = useMemo(
    () => (initialEncoded ? decodePayloadFromUrl(initialEncoded) : null),
    [initialEncoded],
  );

  const [title, setTitle] = useState(
    initialShare?.title ?? decodedInitial?.title ?? "我的台服艦隊配置",
  );
  const [description, setDescription] = useState(
    initialShare?.description ?? decodedInitial?.description ?? "",
  );
  const [payload, setPayload] = useState<FleetPayload>(() => {
    const src = initialShare?.payload ?? decodedInitial?.payload ?? EMPTY_PAYLOAD;
    return {
      main: [src.main[0] ?? null, src.main[1] ?? null, src.main[2] ?? null],
      vanguard: [src.vanguard[0] ?? null, src.vanguard[1] ?? null, src.vanguard[2] ?? null],
      submarine: [
        src.submarine?.[0] ?? null,
        src.submarine?.[1] ?? null,
        src.submarine?.[2] ?? null,
      ],
    };
  });
  const [showSubmarines, setShowSubmarines] = useState(
    Boolean(payload.submarine?.some((s) => s !== null)),
  );

  // Hydrated details cache
  const [shipDetails, setShipDetails] = useState<Record<number, ShipDetailDto>>(
    initialShipDetails ?? {},
  );
  const [equipCache, setEquipCache] = useState<Record<number, EquipmentListItem>>(
    initialEquipCache ?? {},
  );
  const [spweaponCache, setSpweaponCache] = useState<Record<number, SpweaponDto>>({});

  // Share UI state
  const [savingShare, setSavingShare] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<"short" | "instant" | null>(null);

  // Ship Picker modal state
  const [shipPickerTarget, setShipPickerTarget] = useState<{
    section: FleetSection;
    slotIdx: number;
  } | null>(null);
  const [shipSearch, setShipSearch] = useState("");
  const [shipHullFilter, setShipHullFilter] = useState("");
  const [shipCandidates, setShipCandidates] = useState<ShipListItem[]>([]);
  const [loadingShips, setLoadingShips] = useState(false);

  // Equip Picker modal state
  const [equipPickerTarget, setEquipPickerTarget] = useState<{
    section: FleetSection;
    slotIdx: number;
    equipSlotIdx: number;
    allowedTypes: number[];
    hullType?: number;
  } | null>(null);
  const [equipSearch, setEquipSearch] = useState("");
  const [equipCandidates, setEquipCandidates] = useState<EquipmentListItem[]>([]);
  const [loadingEquips, setLoadingEquips] = useState(false);

  // Spweapon Picker modal state
  const [spPickerTarget, setSpPickerTarget] = useState<{
    section: FleetSection;
    slotIdx: number;
    shipGroupId: number;
    hullType?: number;
  } | null>(null);
  const [spCandidates, setSpCandidates] = useState<SpweaponDto[]>([]);
  const [loadingSp, setLoadingSp] = useState(false);

  // Hydrate any ships/equips/spweapons referenced in payload
  useEffect(() => {
    const allSlots = [...payload.main, ...payload.vanguard, ...(payload.submarine ?? [])].filter(
      (s): s is FleetSlotConfig => s !== null,
    );

    const missingShipIds = Array.from(
      new Set(allSlots.map((s) => s.groupId).filter((id) => !shipDetails[id])),
    );
    if (missingShipIds.length > 0) {
      void Promise.all(missingShipIds.map((id) => fetchShipDetail(id))).then((results) => {
        setShipDetails((prev) => {
          const next = { ...prev };
          for (const d of results) {
            if (d) next[d.groupId] = d;
          }
          return next;
        });
      });
    }

    const missingEquipIds = Array.from(
      new Set(
        allSlots
          .flatMap((s) => s.equips)
          .filter((id): id is number => id !== null && !equipCache[id]),
      ),
    );
    if (missingEquipIds.length > 0) {
      void Promise.all(
        missingEquipIds.map(async (id) => {
          const res = await fetchEquipments(new URLSearchParams({ q: String(id), pageSize: "10" }));
          return res?.items.find((item) => item.groupId === id) ?? null;
        }),
      ).then((results) => {
        setEquipCache((prev) => {
          const next = { ...prev };
          for (const eq of results) {
            if (eq) next[eq.groupId] = eq;
          }
          return next;
        });
      });
    }

    const missingSpIds = Array.from(
      new Set(
        allSlots
          .map((s) => s.spweaponGroupId)
          .filter((id): id is number => id !== null && !spweaponCache[id]),
      ),
    );
    if (missingSpIds.length > 0) {
      void Promise.all(
        missingSpIds.map(async (id) => {
          const res = await fetchSpweapons(new URLSearchParams({ q: String(id), pageSize: "10" }));
          return res?.items.find((item) => item.groupId === id) ?? null;
        }),
      ).then((results) => {
        setSpweaponCache((prev) => {
          const next = { ...prev };
          for (const sp of results) {
            if (sp) next[sp.groupId] = sp;
          }
          return next;
        });
      });
    }
  }, [payload, shipDetails, equipCache, spweaponCache]);

  // Search ships for picker
  useEffect(() => {
    if (!shipPickerTarget) return;
    const teamType = SECTION_META[shipPickerTarget.section].teamType;
    const timer = setTimeout(async () => {
      setLoadingShips(true);
      const params = new URLSearchParams({ sort: "rarity", order: "desc", pageSize: "60" });
      if (shipSearch.trim()) params.set("q", shipSearch.trim());
      if (shipHullFilter) params.set("hullType", shipHullFilter);
      const res = await fetchShips(params);
      const filtered = (res?.items ?? []).filter((ship) => {
        const hull = HULL_TYPE_FALLBACK_MAP[ship.hullType];
        return !hull || hull.teamType === teamType;
      });
      setShipCandidates(filtered);
      setLoadingShips(false);
    }, 150);
    return () => clearTimeout(timer);
  }, [shipPickerTarget, shipSearch, shipHullFilter]);

  // Search equipments for picker
  useEffect(() => {
    if (!equipPickerTarget) return;
    const timer = setTimeout(async () => {
      setLoadingEquips(true);
      const params = new URLSearchParams({ sort: "rarity", order: "desc", pageSize: "48" });
      if (equipSearch.trim()) params.set("q", equipSearch.trim());
      if (equipPickerTarget.allowedTypes.length > 0) {
        params.set("types", equipPickerTarget.allowedTypes.join(","));
      }
      if (equipPickerTarget.hullType !== undefined) {
        params.set("hullType", String(equipPickerTarget.hullType));
      }
      const res = await fetchEquipments(params);
      setEquipCandidates(res?.items ?? []);
      setLoadingEquips(false);
    }, 150);
    return () => clearTimeout(timer);
  }, [equipPickerTarget, equipSearch]);

  // Load spweapons for picker (專屬優先 + 依該艦艦種過濾之全部通用兵裝)
  useEffect(() => {
    if (!spPickerTarget) return;
    setLoadingSp(true);
    const generalParams = new URLSearchParams({ generalOnly: "true", pageSize: "100" });
    if (spPickerTarget.hullType) {
      generalParams.set("hullType", String(spPickerTarget.hullType));
    }
    void Promise.all([
      fetchSpweapons(
        new URLSearchParams({ shipGroupId: String(spPickerTarget.shipGroupId), pageSize: "10" }),
      ),
      fetchSpweapons(generalParams),
    ]).then(([uniqueRes, generalRes]) => {
      const uniqueItems = uniqueRes?.items ?? [];
      const generalItems = generalRes?.items ?? [];
      setSpCandidates([...uniqueItems, ...generalItems]);
      setLoadingSp(false);
    });
  }, [spPickerTarget]);

  const updateSlot = useCallback(
    (
      section: FleetSection,
      slotIdx: number,
      updater: (prev: FleetSlotConfig | null) => FleetSlotConfig | null,
    ) => {
      setPayload((prev) => {
        const list = [...(prev[section] ?? [null, null, null])];
        list[slotIdx] = updater(list[slotIdx] ?? null);
        return { ...prev, [section]: list };
      });
      setShareUrl(null);
    },
    [],
  );

  // Fleet Analytics
  const analytics = useMemo(() => {
    const surfaceSlots = [...payload.main, ...payload.vanguard].filter(
      (s): s is FleetSlotConfig => s !== null,
    );
    let totalOil = 0;
    let totalSpeed = 0;
    let totalAir = 0;
    let totalAa = 0;
    let totalCannon = 0;
    let speedCount = 0;

    for (const slot of surfaceSlots) {
      const detail = shipDetails[slot.groupId];
      const maxVariant = detail?.variants[detail.variants.length - 1];
      if (!detail || !maxVariant) continue;

      const intimacy =
        INTIMACY_PRESETS.find((p) => p.key === slot.intimacy) ?? INTIMACY_PRESETS[3]!;
      const stats = calculateShipStats({
        level: slot.level,
        intimacyMultiplier: intimacy.multiplier,
        baseAttrs: maxVariant.baseAttrs,
        growthAttrs: maxVariant.growthAttrs,
        growthExtraAttrs: maxVariant.growthExtraAttrs,
        strengthenAttrs: maxVariant.strengthenAttrs,
      });

      let equipAir = 0;
      let equipAa = 0;
      let equipCannon = 0;
      let equipSpeed = 0;
      for (const eqId of slot.equips) {
        if (!eqId) continue;
        const eq = equipCache[eqId];
        if (!eq) continue;
        equipAir += eq.maxAttrs.air ?? 0;
        equipAa += eq.maxAttrs.antiaircraft ?? 0;
        equipCannon += eq.maxAttrs.cannon ?? 0;
        equipSpeed += eq.maxAttrs.speed ?? 0;
      }

      totalOil += maxVariant.oilAtEnd;
      totalSpeed += stats.speed + equipSpeed;
      speedCount++;
      totalAir += stats.air + equipAir;
      totalAa += stats.antiaircraft + equipAa;
      totalCannon += stats.cannon + equipCannon;
    }

    return {
      shipCount: surfaceSlots.length,
      totalOil,
      avgSpeed: speedCount > 0 ? Number((totalSpeed / speedCount).toFixed(1)) : 0,
      totalAir,
      totalAa,
      totalCannon,
    };
  }, [payload, shipDetails, equipCache]);

  const handleCreateShortLink = async () => {
    setSavingShare(true);
    const created = await createFleetShare({
      title: title.trim() || "未命名艦隊配置",
      description: description.trim(),
      payload,
    });
    setSavingShare(false);

    if (created && typeof window !== "undefined") {
      const fullUrl = `${window.location.origin}/builder/s/${created.slug}`;
      setShareUrl(fullUrl);
      await navigator.clipboard.writeText(fullUrl).catch(() => {});
      setCopiedKey("short");
      setTimeout(() => setCopiedKey(null), 2500);
    }
  };

  const handleCopyInstantLink = async () => {
    if (typeof window === "undefined") return;
    const encoded = encodePayloadToUrl(title, description, payload);
    const url = `${window.location.origin}/builder?f=${encoded}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedKey("instant");
    setTimeout(() => setCopiedKey(null), 2500);
  };

  const sectionsToRender: FleetSection[] = showSubmarines
    ? ["main", "vanguard", "submarine"]
    : ["main", "vanguard"];

  const hullOptionsForPicker = useMemo(() => {
    if (!shipPickerTarget) return [];
    const teamType = SECTION_META[shipPickerTarget.section].teamType;
    return Object.values(HULL_TYPE_FALLBACK_MAP).filter((h) => h.teamType === teamType);
  }, [shipPickerTarget]);

  const cdPresetHref = useMemo(() => {
    const mainSlots = payload.main.filter((s): s is FleetSlotConfig => s !== null);
    if (mainSlots.length === 0) return null;

    const presetRows = mainSlots.map((slot, idx) => {
      const detail = shipDetails[slot.groupId];
      const maxVariant = detail?.variants[detail.variants.length - 1];
      const isCarrier = detail ? detail.hullType === 6 || detail.hullType === 7 : true;
      const mode: "airstrike" | "gun" = isCarrier ? "airstrike" : "gun";

      if (mode === "gun") {
        const eqId = slot.equips[0] ?? null;
        const eq = eqId ? equipCache[eqId] : undefined;
        return {
          id: `fleet-${idx + 1}`,
          mode,
          shipGroupId: slot.groupId,
          level: slot.level,
          intimacy: slot.intimacy,
          slotEquips: [
            {
              equipGroupId: eqId,
              baseReloadSec: eq?.baseReloadSec && eq.baseReloadSec > 0 ? eq.baseReloadSec : 22,
              count: 1,
              name: eq?.name ?? "主炮（預設 22s）",
            },
          ],
        };
      }

      const planeSlots = [0, 1, 2].map((sIdx) => {
        const eqId = slot.equips[sIdx] ?? null;
        const eq = eqId ? equipCache[eqId] : undefined;
        const baseCount = maxVariant?.equipSlots[sIdx]?.baseCount ?? 3;
        return {
          equipGroupId: eqId,
          baseReloadSec: eq?.baseReloadSec && eq.baseReloadSec > 0 ? eq.baseReloadSec : 11.2,
          count: Math.max(1, baseCount),
          name: eq?.name ?? `艦載機槽 ${sIdx + 1}`,
        };
      });

      return {
        id: `fleet-${idx + 1}`,
        mode,
        shipGroupId: slot.groupId,
        level: slot.level,
        intimacy: slot.intimacy,
        slotEquips: planeSlots,
      };
    });

    try {
      const json = JSON.stringify(presetRows);
      const bytes = new TextEncoder().encode(json);
      let bin = "";
      for (const b of bytes) bin += String.fromCharCode(b);
      const encoded = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      return `/tools/cd?preset=${encoded}`;
    } catch {
      return "/tools/cd";
    }
  }, [payload.main, shipDetails, equipCache]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
              {readOnly ? title : "艦隊配隊與分享器"}
            </h1>
            {initialShare ? <Badge variant="gold">瀏覽 {initialShare.viewCount} 次</Badge> : null}
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            {readOnly
              ? description || "由玩家分享的碧藍航線台服艦隊編組配置"
              : "自由編排主力／先鋒／潛艇艦隊，自動依槽位過濾合法裝備與專屬兵裝，一鍵產生永久短網址分享"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cdPresetHref ? (
            <Button asChild variant="outline" size="sm">
              <Link href={cdPresetHref}>
                <Timer className="h-3.5 w-3.5 text-amber-300" />
                帶入 CD 調速
              </Link>
            </Button>
          ) : null}
          {readOnly && initialShare ? (
            <Button asChild size="sm">
              <Link
                href={`/builder?f=${encodePayloadToUrl(initialShare.title, initialShare.description, initialShare.payload)}`}
              >
                複製到我的配隊器編輯
              </Link>
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleCopyInstantLink()}
              >
                {copiedKey === "instant" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Link2 className="h-3.5 w-3.5" />
                )}
                {copiedKey === "instant" ? "已複製即時連結" : "複製即時連結"}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingShare || analytics.shipCount === 0}
                onClick={() => void handleCreateShortLink()}
              >
                {copiedKey === "short" ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Share2 className="h-3.5 w-3.5" />
                )}
                {savingShare
                  ? "產生中..."
                  : copiedKey === "short"
                    ? "已複製短網址"
                    : "產生短網址分享"}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Generated Short Link Banner */}
      {shareUrl ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-xs">
          <div className="min-w-0 flex-1">
            <div className="font-medium text-emerald-300">
              永久分享短網址已建立（可直接貼到 Discord 預覽）
            </div>
            <Link
              href={shareUrl}
              className="mt-0.5 block truncate font-mono text-zinc-200 underline"
            >
              {shareUrl}
            </Link>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              void navigator.clipboard.writeText(shareUrl);
              setCopiedKey("short");
              setTimeout(() => setCopiedKey(null), 2000);
            }}
          >
            <Copy className="h-3.5 w-3.5" />
            複製
          </Button>
        </div>
      ) : null}

      {/* Editable Metadata + Live Fleet Analytics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {!readOnly ? (
          <Card className="lg:col-span-6">
            <CardContent className="space-y-3 p-4">
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="fleet-title" className="text-[11px] text-zinc-400">
                    配隊名稱
                  </label>
                  <Input
                    id="fleet-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例：14-4 道中自律、大世界對重甲航母隊"
                    className="mt-1 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="fleet-desc" className="text-[11px] text-zinc-400">
                    戰術備註（選填）
                  </label>
                  <Input
                    id="fleet-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="例：海倫娜 20s 軸、全體滿強化"
                    className="mt-1 text-xs"
                  />
                </div>
              </div>
              <div className="flex items-center justify-between pt-1 text-xs">
                <label className="flex cursor-pointer items-center gap-2 text-zinc-400">
                  <input
                    type="checkbox"
                    checked={showSubmarines}
                    onChange={(e) => setShowSubmarines(e.target.checked)}
                    className="h-3.5 w-3.5 accent-zinc-200"
                  />
                  顯示潛艇艦隊（3 槽）
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setPayload(EMPTY_PAYLOAD);
                    setShareUrl(null);
                  }}
                  className="inline-flex items-center gap-1 text-zinc-500 hover:text-zinc-200"
                >
                  <Trash2 className="h-3 w-3" />
                  清空配置
                </button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        <Card className={readOnly ? "lg:col-span-12" : "lg:col-span-6"}>
          <CardContent className="grid grid-cols-3 gap-2 p-4 sm:grid-cols-5">
            <div className="rounded border border-zinc-800/80 bg-zinc-900/40 p-2.5">
              <div className="text-[10px] text-zinc-500">總油耗</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-amber-300">
                {analytics.totalOil}
              </div>
            </div>
            <div className="rounded border border-zinc-800/80 bg-zinc-900/40 p-2.5">
              <div className="text-[10px] text-zinc-500">平均航速</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-zinc-100">
                {analytics.avgSpeed}
              </div>
            </div>
            <div className="rounded border border-zinc-800/80 bg-zinc-900/40 p-2.5">
              <div className="text-[10px] text-zinc-500">合計炮擊</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-zinc-100">
                {analytics.totalCannon}
              </div>
            </div>
            <div className="rounded border border-zinc-800/80 bg-zinc-900/40 p-2.5">
              <div className="text-[10px] text-zinc-500">合計航空</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-zinc-100">
                {analytics.totalAir}
              </div>
            </div>
            <div className="rounded border border-zinc-800/80 bg-zinc-900/40 p-2.5">
              <div className="text-[10px] text-zinc-500">合計防空</div>
              <div className="mt-0.5 font-mono text-base font-semibold text-zinc-100">
                {analytics.totalAa}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Fleet Sections (Main / Vanguard / Optional Submarine) */}
      {sectionsToRender.map((section) => {
        const meta = SECTION_META[section];
        const slots = payload[section] ?? [null, null, null];

        return (
          <section key={section} className="space-y-3">
            <h2 className="text-sm font-semibold text-zinc-200">{meta.title}</h2>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              {[0, 1, 2].map((slotIdx) => {
                const slot = slots[slotIdx] ?? null;
                const detail = slot ? shipDetails[slot.groupId] : undefined;
                const maxVariant = detail?.variants[detail.variants.length - 1];
                const iconUrl = getAssetUrl(detail?.iconPath);
                const rarityInfo = detail ? RARITY_MAP[detail.rarity] : undefined;
                const hullInfo = detail ? HULL_TYPE_FALLBACK_MAP[detail.hullType] : undefined;
                const spItem = slot?.spweaponGroupId
                  ? spweaponCache[slot.spweaponGroupId]
                  : undefined;

                if (!slot) {
                  return (
                    <div
                      key={slotIdx}
                      className="flex min-h-[210px] flex-col items-center justify-center rounded-lg border border-dashed border-zinc-800 bg-zinc-950/40 p-5 text-center"
                    >
                      <div className="text-xs font-medium text-zinc-500">
                        {meta.slotNames[slotIdx]}
                      </div>
                      {!readOnly ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-3"
                          onClick={() => {
                            setShipSearch("");
                            setShipHullFilter("");
                            setShipPickerTarget({ section, slotIdx });
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          選擇艦船
                        </Button>
                      ) : (
                        <span className="mt-2 text-xs text-zinc-600">空槽位</span>
                      )}
                    </div>
                  );
                }

                return (
                  <Card key={slotIdx} className="flex flex-col justify-between">
                    <CardHeader className="p-3.5 pb-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <Link
                            href={`/ships/${slot.groupId}`}
                            className={`h-14 w-14 shrink-0 overflow-hidden rounded-md bg-zinc-900 ${
                              detail ? getRarityFrameClass(detail.rarity) : "border border-zinc-700"
                            }`}
                          >
                            {iconUrl ? (
                              <img
                                src={iconUrl}
                                alt={detail?.name ?? ""}
                                width={56}
                                height={56}
                                className="h-14 w-14 object-cover"
                              />
                            ) : null}
                          </Link>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] text-zinc-500">
                                {meta.slotNames[slotIdx]}
                              </span>
                              {rarityInfo ? (
                                <span
                                  className={`font-mono text-[10px] font-semibold ${
                                    detail ? getRarityTextClass(detail.rarity) : ""
                                  }`}
                                >
                                  {rarityInfo.shortCode}
                                </span>
                              ) : null}
                            </div>
                            <Link
                              href={`/ships/${slot.groupId}`}
                              className="block truncate text-sm font-semibold text-zinc-100 hover:underline"
                            >
                              {detail?.name ?? `Ship #${slot.groupId}`}
                            </Link>
                            <div className="text-[11px] text-zinc-500">
                              {detail ? getNationalityName(detail.nationality) : ""} ·{" "}
                              {hullInfo?.nameTw ?? ""} · 油耗 {maxVariant?.oilAtEnd ?? 0}
                            </div>
                          </div>
                        </div>

                        {!readOnly ? (
                          <button
                            type="button"
                            aria-label="移除艦船"
                            onClick={() => updateSlot(section, slotIdx, () => null)}
                            className="cursor-pointer rounded p-1 text-zinc-500 hover:bg-zinc-900 hover:text-zinc-200"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>

                      {/* Level & Intimacy inline controls */}
                      <div className="mt-2.5 flex items-center gap-2 text-[11px]">
                        <span className="text-zinc-500">Lv.</span>
                        {readOnly ? (
                          <span className="font-mono text-zinc-200">{slot.level}</span>
                        ) : (
                          <input
                            type="number"
                            min={1}
                            max={125}
                            value={slot.level}
                            onChange={(e) =>
                              updateSlot(section, slotIdx, (cur) =>
                                cur
                                  ? {
                                      ...cur,
                                      level: Math.max(
                                        1,
                                        Math.min(125, Number(e.target.value) || 1),
                                      ),
                                    }
                                  : null,
                              )
                            }
                            className="h-6 w-14 rounded border border-zinc-800 bg-zinc-950 px-1.5 font-mono text-xs text-zinc-100"
                          />
                        )}
                        {readOnly ? (
                          <Badge variant="secondary">
                            {INTIMACY_PRESETS.find((p) => p.key === slot.intimacy)?.label ??
                              slot.intimacy}
                          </Badge>
                        ) : (
                          <select
                            value={slot.intimacy}
                            onChange={(e) =>
                              updateSlot(section, slotIdx, (cur) =>
                                cur ? { ...cur, intimacy: e.target.value } : null,
                              )
                            }
                            className="h-6 flex-1 rounded border border-zinc-800 bg-zinc-950 px-1.5 text-[11px] text-zinc-300"
                          >
                            {INTIMACY_PRESETS.map((p) => (
                              <option key={p.key} value={p.key}>
                                {p.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </CardHeader>

                    {/* 5 Equipment Slots + 1 Augment Slot */}
                    <CardContent className="space-y-1.5 p-3.5 pt-0">
                      <div className="grid grid-cols-5 gap-1.5">
                        {[0, 1, 2, 3, 4].map((eqSlotIdx) => {
                          const eqId = slot.equips[eqSlotIdx] ?? null;
                          const eqItem = eqId ? equipCache[eqId] : undefined;
                          const slotMeta = maxVariant?.equipSlots[eqSlotIdx];
                          const eqIconUrl = getAssetUrl(eqItem?.iconPath);
                          const allowedTypes = slotMeta?.equipTypes ?? [];

                          return (
                            <button
                              key={eqSlotIdx}
                              type="button"
                              disabled={readOnly}
                              title={
                                eqItem
                                  ? `${eqItem.name} (${eqItem.maxEnhanceLabel})`
                                  : `裝備槽 ${eqSlotIdx + 1} (${allowedTypes.map((t) => EQUIP_TYPE_FALLBACK_MAP[t]?.nameTw ?? t).join("/")})`
                              }
                              onClick={() => {
                                if (readOnly) return;
                                setEquipSearch("");
                                setEquipPickerTarget({
                                  section,
                                  slotIdx,
                                  equipSlotIdx: eqSlotIdx,
                                  allowedTypes,
                                  hullType: detail?.hullType,
                                });
                              }}
                              className="group relative flex aspect-square flex-col items-center justify-center overflow-hidden rounded border border-zinc-800 bg-zinc-900/60 p-0.5 text-[9px] text-zinc-500 transition-colors hover:border-zinc-500 disabled:cursor-default"
                            >
                              {eqIconUrl ? (
                                <img
                                  src={eqIconUrl}
                                  alt={eqItem?.name ?? ""}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <span className="px-0.5 text-center leading-tight">
                                  {eqSlotIdx < 3 ? `武${eqSlotIdx + 1}` : `設${eqSlotIdx - 2}`}
                                </span>
                              )}
                              {slotMeta && eqSlotIdx < 3 ? (
                                <span className="absolute bottom-0 right-0 rounded-tl bg-zinc-950/85 px-1 font-mono text-[8px] text-zinc-300">
                                  {Math.round(slotMeta.efficiency * 100)}%
                                </span>
                              ) : null}
                            </button>
                          );
                        })}
                      </div>

                      {/* Augment slot */}
                      <button
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          if (readOnly) return;
                          setSpPickerTarget({
                            section,
                            slotIdx,
                            shipGroupId: slot.groupId,
                            hullType: detail?.hullType,
                          });
                        }}
                        className="flex w-full items-center justify-between rounded border border-zinc-800/90 bg-zinc-900/40 px-2.5 py-1.5 text-left text-[11px] text-zinc-400 transition-colors hover:border-zinc-600 hover:text-zinc-200 disabled:cursor-default"
                      >
                        <span className="truncate">
                          兵裝：{spItem ? spItem.name : "未選擇特殊兵裝"}
                        </span>
                        {spItem?.uniqueShipGroupId === slot.groupId ? (
                          <Badge variant="gold" className="ml-1 shrink-0 text-[9px]">
                            專屬
                          </Badge>
                        ) : null}
                      </button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Ship Picker Modal */}
      {shipPickerTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-3xl flex-col rounded-xl border border-zinc-800 bg-[#0c0c0f] shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  選擇{SECTION_META[shipPickerTarget.section].title} —{" "}
                  {SECTION_META[shipPickerTarget.section].slotNames[shipPickerTarget.slotIdx]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShipPickerTarget(null)}
                className="cursor-pointer rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2 border-b border-zinc-800/80 p-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <Input
                  autoFocus
                  value={shipSearch}
                  onChange={(e) => setShipSearch(e.target.value)}
                  placeholder="搜尋船名或代號..."
                  className="pl-8 text-xs"
                />
              </div>
              <select
                value={shipHullFilter}
                onChange={(e) => setShipHullFilter(e.target.value)}
                className="h-9 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200"
              >
                <option value="">全部符合艦種</option>
                {hullOptionsForPicker.map((h) => (
                  <option key={h.code} value={h.code}>
                    {h.nameTw} ({h.shortCode})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto p-3 sm:grid-cols-2 md:grid-cols-3">
              {loadingShips ? (
                <div className="col-span-full py-10 text-center text-xs text-zinc-500">
                  載入中...
                </div>
              ) : shipCandidates.length === 0 ? (
                <div className="col-span-full py-10 text-center text-xs text-zinc-500">
                  找不到符合此位置的艦船
                </div>
              ) : (
                shipCandidates.map((ship) => {
                  const iconUrl = getAssetUrl(ship.iconPath);
                  const rInfo = RARITY_MAP[ship.rarity];
                  const hInfo = HULL_TYPE_FALLBACK_MAP[ship.hullType];
                  return (
                    <button
                      key={ship.groupId}
                      type="button"
                      onClick={() => {
                        updateSlot(shipPickerTarget.section, shipPickerTarget.slotIdx, () => ({
                          groupId: ship.groupId,
                          level: 125,
                          intimacy: "love",
                          equips: [null, null, null, null, null],
                          spweaponGroupId: null,
                        }));
                        setShipPickerTarget(null);
                      }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-md border border-zinc-800 bg-zinc-950 p-2 text-left transition-colors hover:border-zinc-500 hover:bg-zinc-900"
                    >
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded border border-zinc-800 bg-zinc-900">
                        {iconUrl ? (
                          <img
                            src={iconUrl}
                            alt={ship.name}
                            width={48}
                            height={48}
                            className="h-12 w-12 object-cover"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-zinc-100">
                          {ship.name}
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-[10px] text-zinc-400">
                          <span>
                            {getNationalityName(ship.nationality)} · {hInfo?.shortCode}
                          </span>
                          <span style={{ color: rInfo?.color }} className="font-mono font-semibold">
                            {rInfo?.shortCode}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Equipment Picker Modal */}
      {equipPickerTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-zinc-800 bg-[#0c0c0f] shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-100">
                  選擇槽位 {equipPickerTarget.equipSlotIdx + 1} 裝備
                </h3>
                <p className="text-[11px] text-zinc-500">
                  已自動過濾合法裝備類型：
                  {equipPickerTarget.allowedTypes
                    .map((t) => EQUIP_TYPE_FALLBACK_MAP[t]?.nameTw ?? t)
                    .join("、")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEquipPickerTarget(null)}
                className="cursor-pointer rounded p-1 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2 border-b border-zinc-800/80 p-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <Input
                  autoFocus
                  value={equipSearch}
                  onChange={(e) => setEquipSearch(e.target.value)}
                  placeholder="搜尋裝備名稱..."
                  className="pl-8 text-xs"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  updateSlot(equipPickerTarget.section, equipPickerTarget.slotIdx, (cur) => {
                    if (!cur) return null;
                    const nextEquips = [...cur.equips];
                    nextEquips[equipPickerTarget.equipSlotIdx] = null;
                    return { ...cur, equips: nextEquips };
                  });
                  setEquipPickerTarget(null);
                }}
              >
                卸下裝備
              </Button>
            </div>

            <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto p-3 sm:grid-cols-2">
              {loadingEquips ? (
                <div className="col-span-full py-10 text-center text-xs text-zinc-500">
                  載入中...
                </div>
              ) : (
                equipCandidates.map((eq) => {
                  const eqIconUrl = getAssetUrl(eq.iconPath);
                  const rInfo = RARITY_MAP[eq.rarity];
                  return (
                    <button
                      key={eq.groupId}
                      type="button"
                      onClick={() => {
                        setEquipCache((prev) => ({ ...prev, [eq.groupId]: eq }));
                        updateSlot(equipPickerTarget.section, equipPickerTarget.slotIdx, (cur) => {
                          if (!cur) return null;
                          const nextEquips = [...cur.equips];
                          nextEquips[equipPickerTarget.equipSlotIdx] = eq.groupId;
                          return { ...cur, equips: nextEquips };
                        });
                        setEquipPickerTarget(null);
                      }}
                      className="flex cursor-pointer items-center gap-2.5 rounded-md border border-zinc-800 bg-zinc-950 p-2 text-left transition-colors hover:border-zinc-500 hover:bg-zinc-900"
                    >
                      <div className="h-11 w-11 shrink-0 overflow-hidden rounded border border-zinc-800 bg-zinc-900 p-0.5">
                        {eqIconUrl ? (
                          <img
                            src={eqIconUrl}
                            alt={eq.name}
                            className="h-full w-full object-contain"
                          />
                        ) : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-zinc-100">{eq.name}</div>
                        <div className="mt-0.5 flex items-center justify-between text-[10px] text-zinc-400">
                          <span>
                            T{eq.tech} {eq.baseReloadSec ? `· ${eq.baseReloadSec}s` : ""}
                          </span>
                          <span style={{ color: rInfo?.color }} className="font-mono font-semibold">
                            {rInfo?.shortCode}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Spweapon Picker Modal */}
      {spPickerTarget ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="flex max-h-[80vh] w-full max-w-xl flex-col rounded-xl border border-zinc-800 bg-[#0c0c0f] shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
              <h3 className="text-sm font-semibold text-zinc-100">選擇特殊兵裝（專屬優先）</h3>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    updateSlot(spPickerTarget.section, spPickerTarget.slotIdx, (cur) =>
                      cur ? { ...cur, spweaponGroupId: null } : null,
                    );
                    setSpPickerTarget(null);
                  }}
                >
                  卸下
                </Button>
                <button
                  type="button"
                  onClick={() => setSpPickerTarget(null)}
                  className="cursor-pointer rounded p-1 text-zinc-400 hover:text-zinc-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2 overflow-y-auto p-3">
              {loadingSp ? (
                <div className="py-8 text-center text-xs text-zinc-500">載入中...</div>
              ) : spCandidates.length === 0 ? (
                <div className="py-8 text-center text-xs text-zinc-500">
                  此艦種暫無可用的特殊兵裝
                </div>
              ) : (
                spCandidates.map((sp) => (
                  <button
                    key={sp.groupId}
                    type="button"
                    onClick={() => {
                      setSpweaponCache((prev) => ({ ...prev, [sp.groupId]: sp }));
                      updateSlot(spPickerTarget.section, spPickerTarget.slotIdx, (cur) =>
                        cur ? { ...cur, spweaponGroupId: sp.groupId } : null,
                      );
                      setSpPickerTarget(null);
                    }}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-md border border-zinc-800 bg-zinc-950 p-3 text-left transition-colors hover:border-zinc-500 hover:bg-zinc-900"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`font-mono text-[10px] font-semibold ${getRarityTextClass(sp.rarity)}`}
                        >
                          {RARITY_MAP[sp.rarity]?.shortCode}
                        </span>
                        <span className="text-xs font-medium text-zinc-100">{sp.name}</span>
                        {sp.uniqueShipGroupId === spPickerTarget.shipGroupId ? (
                          <Badge variant="gold">專屬兵裝</Badge>
                        ) : (
                          <Badge variant="secondary">通用</Badge>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-[10px] text-zinc-400">
                        {sp.attr1 && sp.val1 > 0 ? (
                          <span>
                            {ATTR_LABELS_TW[sp.attr1 as AttrKey] ?? sp.attr1} +{sp.val1}
                          </span>
                        ) : null}
                        {sp.attr2 && sp.val2 > 0 ? (
                          <span>
                            {ATTR_LABELS_TW[sp.attr2 as AttrKey] ?? sp.attr2} +{sp.val2}
                          </span>
                        ) : null}
                      </div>
                      {sp.effectSkill ? (
                        <div className="mt-0.5 truncate text-[11px] text-zinc-500">
                          {sp.effectSkill.name}
                        </div>
                      ) : null}
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-zinc-500">
                      Lv.{sp.maxLevel}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
