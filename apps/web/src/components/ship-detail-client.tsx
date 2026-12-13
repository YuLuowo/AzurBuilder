"use client";

import { Live2dViewer } from "@/components/live2d-viewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { fetchSkinVoices, getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import {
  ARMOR_TYPE_MAP,
  ATTR_KEYS,
  ATTR_LABELS_TW,
  type ChapterDto,
  EQUIP_TYPE_FALLBACK_MAP,
  type EquipmentListItem,
  HULL_TYPE_FALLBACK_MAP,
  INTIMACY_PRESETS,
  RARITY_MAP,
  type ShipDetailDto,
  type SpweaponDto,
  calculateShipStats,
  formatSkillDescription,
  getNationalityName,
} from "@azurbuilder/core";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

interface Props {
  ship: ShipDetailDto;
  uniqueSpweapon?: SpweaponDto | null;
  dropChapters?: ChapterDto[];
  recommendedBySlot?: Record<number, EquipmentListItem[]>;
}

export function ShipDetailClient({
  ship,
  uniqueSpweapon = null,
  dropChapters = [],
  recommendedBySlot = {},
}: Props) {
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(
    Math.max(0, ship.variants.length - 1),
  );
  const [selectedSkinId, setSelectedSkinId] = useState(ship.defaultSkinId);
  const [live2dMode, setLive2dMode] = useState(false);
  const [level, setLevel] = useState(125);
  const [intimacyKey, setIntimacyKey] = useState("love");
  const [skillLevel, setSkillLevel] = useState(10);

  const [voices, setVoices] = useState<Record<string, unknown> | null>(null);
  const [loadingVoices, setLoadingVoices] = useState(false);

  const activeVariant = ship.variants[selectedVariantIdx] ?? ship.variants[0];
  const activeSkin = ship.skins.find((s) => s.skinId === selectedSkinId) ?? ship.skins[0];
  const intimacy = INTIMACY_PRESETS.find((p) => p.key === intimacyKey) ?? INTIMACY_PRESETS[3]!;

  const computedStats = useMemo(() => {
    if (!activeVariant) return null;
    return calculateShipStats({
      level,
      intimacyMultiplier: intimacy.multiplier,
      baseAttrs: activeVariant.baseAttrs,
      growthAttrs: activeVariant.growthAttrs,
      growthExtraAttrs: activeVariant.growthExtraAttrs,
      strengthenAttrs: activeVariant.strengthenAttrs,
    });
  }, [activeVariant, level, intimacy.multiplier]);

  const paintingUrl = getAssetUrl(activeSkin?.assets.painting);
  const iconUrl = getAssetUrl(ship.iconPath);
  const rarityInfo = RARITY_MAP[ship.rarity];
  const hullInfo = HULL_TYPE_FALLBACK_MAP[ship.hullType];
  const armorInfo = ARMOR_TYPE_MAP[ship.armorType];

  const handleLoadVoices = async () => {
    if (!activeSkin) return;
    setLoadingVoices(true);
    const data = await fetchSkinVoices(activeSkin.skinId);
    setVoices(data?.lines ?? {});
    setLoadingVoices(false);
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
        <Link
          href="/ships"
          className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          艦船圖鑑
        </Link>
        <span>/</span>
        <span className="text-zinc-300">{ship.name}</span>
      </nav>

      {/* Ship Identity Header */}
      <div className="flex flex-col gap-4 rounded-lg border border-zinc-800/90 bg-zinc-950/70 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div
            className={`h-16 w-16 shrink-0 overflow-hidden rounded-md bg-zinc-900 ${getRarityFrameClass(ship.rarity)}`}
          >
            {iconUrl ? (
              <img
                src={iconUrl}
                alt={ship.name}
                width={64}
                height={64}
                className="h-16 w-16 object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-mono text-xs text-zinc-600">
                #{ship.indexId}
              </div>
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] text-zinc-500">No.{ship.indexId}</span>
              <Badge variant="outline" className={ship.rarity === 6 ? "ur-badge" : undefined}>
                <span className={getRarityTextClass(ship.rarity)}>
                  {rarityInfo?.shortCode} · {rarityInfo?.nameTw}
                </span>
              </Badge>
              <Badge variant="secondary">{hullInfo?.nameTw ?? ship.hullType}</Badge>
              <Badge variant="secondary">{getNationalityName(ship.nationality)}</Badge>
              <Badge variant="secondary">{armorInfo?.nameTw ?? "輕型裝甲"}</Badge>
              {ship.hasRetrofit ? <Badge variant="gold">支援改造</Badge> : null}
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-50">
              {ship.name}
            </h1>
            {ship.englishName ? <p className="text-xs text-zinc-500">{ship.englishName}</p> : null}
          </div>
        </div>

        {ship.obtainMethods.length > 0 ? (
          <div className="flex flex-wrap gap-1.5 sm:max-w-xs sm:justify-end">
            {ship.obtainMethods.map((m) => (
              <span
                key={m}
                className="rounded border border-zinc-800 bg-zinc-900/70 px-2 py-0.5 text-[11px] text-zinc-400"
              >
                {m}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {/* Droppable Chapters Quick Banner */}
      {dropChapters.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-800/80 bg-zinc-900/40 px-4 py-2.5 text-xs">
          <span className="font-medium text-zinc-400">可打撈關卡</span>
          {dropChapters.slice(0, 10).map((ch) => (
            <Link
              key={ch.chapterId}
              href={`/chapters?q=${encodeURIComponent(ch.chapterCode)}&category=${ch.category}`}
              className="rounded border border-zinc-700/80 bg-zinc-950/70 px-2 py-0.5 font-mono text-[11px] text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white"
            >
              {ch.chapterCode}
              {ch.category === "hard" ? " 困難" : ch.category === "event" ? " 活動" : ""}
            </Link>
          ))}
          {dropChapters.length > 10 ? (
            <Link
              href={`/chapters?shipGroupId=${ship.groupId}`}
              className="text-[11px] text-sky-400 hover:underline"
            >
              查看全部 {dropChapters.length} 個關卡 →
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Main Split: Painting Left + Tabbed Reference Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Painting / Interactive Live2D & Skin Selector */}
        <Card className="lg:col-span-5">
          <CardContent className="p-4">
            {activeSkin?.assets.live2d ? (
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="inline-flex rounded-md border border-zinc-800 bg-zinc-950 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setLive2dMode(false)}
                    className={`rounded px-2.5 py-1 transition-colors ${
                      !live2dMode
                        ? "bg-zinc-800 font-medium text-zinc-100"
                        : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    靜態立繪
                  </button>
                  <button
                    type="button"
                    onClick={() => setLive2dMode(true)}
                    className={`rounded px-2.5 py-1 transition-colors ${
                      live2dMode
                        ? "bg-amber-400/90 font-semibold text-zinc-950"
                        : "text-amber-300 hover:text-amber-200"
                    }`}
                  >
                    互動 Live2D
                  </button>
                </div>
                <Link
                  href={`/live2d?skinId=${activeSkin.skinId}`}
                  className="text-xs text-sky-400 hover:underline"
                >
                  大螢幕預覽 ↗
                </Link>
              </div>
            ) : null}

            {live2dMode && activeSkin?.assets.live2d ? (
              <Live2dViewer
                key={activeSkin.skinId}
                modelUrl={activeSkin.assets.live2d}
                skinId={activeSkin.skinId}
                shipName={ship.name}
                skinName={activeSkin.name}
                heightClassName="h-[420px]"
              />
            ) : (
              <div className="flex h-[420px] w-full items-center justify-center overflow-hidden rounded-md border border-zinc-800/80 bg-[#0c0c0f]">
                {paintingUrl ? (
                  <img
                    src={paintingUrl}
                    alt={activeSkin?.name ?? ship.name}
                    className="max-h-[400px] w-auto object-contain"
                  />
                ) : (
                  <div className="px-6 text-center text-xs text-zinc-500">
                    此換裝立繪尚未同步（Skin #{activeSkin?.skinId}）
                  </div>
                )}
              </div>
            )}

            {ship.skins.length > 0 ? (
              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span>換裝列表</span>
                  <span className="font-mono text-[11px] text-zinc-500">
                    {ship.skins.length} 套
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ship.skins.map((skin) => (
                    <button
                      key={skin.skinId}
                      type="button"
                      onClick={() => {
                        setSelectedSkinId(skin.skinId);
                        if (!skin.assets.live2d) setLive2dMode(false);
                        setVoices(null);
                      }}
                      className={`cursor-pointer rounded border px-2.5 py-1 text-xs transition-colors ${
                        skin.skinId === activeSkin?.skinId
                          ? "border-zinc-400 bg-zinc-800 text-zinc-100"
                          : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200"
                      }`}
                    >
                      {skin.name}
                      {skin.assets.live2d ? (
                        <span className="ml-1.5 rounded bg-amber-400/20 px-1 text-[9px] font-semibold text-amber-300">
                          L2D
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
                {activeSkin?.desc ? (
                  <p className="rounded-md border border-zinc-800/70 bg-zinc-900/50 p-3 text-xs leading-relaxed text-zinc-400">
                    {activeSkin.desc}
                  </p>
                ) : null}
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Right: Tabs */}
        <div className="lg:col-span-7">
          <Tabs defaultValue="stats">
            <TabsList>
              <TabsTrigger value="stats">面板數值與計算</TabsTrigger>
              <TabsTrigger value="skills">技能與裝備槽</TabsTrigger>
              <TabsTrigger value="tech">艦隊科技</TabsTrigger>
              <TabsTrigger value="voices">語音台詞</TabsTrigger>
            </TabsList>

            {/* Tab 1: Stat Calculator */}
            <TabsContent value="stats">
              <Card>
                <CardHeader className="pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle>Lv.1–125 面板數值計算</CardTitle>
                    <div className="flex flex-wrap gap-1.5">
                      {ship.variants.map((v, idx) => (
                        <button
                          key={v.shipId}
                          type="button"
                          onClick={() => setSelectedVariantIdx(idx)}
                          className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                            idx === selectedVariantIdx
                              ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                              : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                          }`}
                        >
                          {idx}破 ★{v.star}
                        </button>
                      ))}
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-5">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-400">艦船等級</span>
                        <span className="font-mono font-semibold text-zinc-100">Lv. {level}</span>
                      </div>
                      <Slider
                        min={1}
                        max={125}
                        step={1}
                        value={[level]}
                        onValueChange={(vals) => setLevel(vals[0] ?? 125)}
                      />
                      <div className="flex gap-1.5">
                        {[1, 100, 120, 125].map((lv) => (
                          <button
                            key={lv}
                            type="button"
                            onClick={() => setLevel(lv)}
                            className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] ${
                              level === lv
                                ? "border-zinc-500 bg-zinc-800 text-zinc-100"
                                : "border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200"
                            }`}
                          >
                            Lv.{lv}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label htmlFor="intimacy-select" className="block text-xs text-zinc-400">
                        好感度倍率
                      </label>
                      <select
                        id="intimacy-select"
                        value={intimacyKey}
                        onChange={(e) => setIntimacyKey(e.target.value)}
                        className="h-9 w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 text-xs text-zinc-100 focus:border-zinc-600 focus:outline-none"
                      >
                        {INTIMACY_PRESETS.map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <Separator />

                  {computedStats ? (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                      {ATTR_KEYS.filter((k) => k !== "armor").map((key) => (
                        <div
                          key={key}
                          className="rounded-md border border-zinc-800/80 bg-zinc-900/40 px-3 py-2"
                        >
                          <div className="text-[11px] text-zinc-500">{ATTR_LABELS_TW[key]}</div>
                          <div className="mt-0.5 font-mono text-base font-semibold text-zinc-100">
                            {computedStats[key]}
                          </div>
                        </div>
                      ))}
                      <div className="rounded-md border border-zinc-800/80 bg-zinc-900/40 px-3 py-2">
                        <div className="text-[11px] text-zinc-500">滿破油耗</div>
                        <div className="mt-0.5 font-mono text-base font-semibold text-amber-300">
                          {activeVariant?.oilAtEnd ?? 0}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 2: Skills & Equipment Slots */}
            <TabsContent value="skills" className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <CardTitle>艦船技能</CardTitle>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-zinc-400">技能等級</span>
                      <div className="w-24">
                        <Slider
                          min={1}
                          max={10}
                          step={1}
                          value={[skillLevel]}
                          onValueChange={(vals) => setSkillLevel(vals[0] ?? 10)}
                        />
                      </div>
                      <span className="w-10 font-mono font-semibold text-zinc-100">
                        Lv.{skillLevel}
                      </span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {ship.skills.length === 0 ? (
                    <p className="text-xs text-zinc-500">此艦船無主動技能。</p>
                  ) : (
                    ship.skills.map((skill) => {
                      const skillIconUrl = getAssetUrl(skill.iconPath);
                      return (
                        <div
                          key={skill.skillId}
                          className="flex gap-3 rounded-md border border-zinc-800/80 bg-zinc-900/40 p-3.5"
                        >
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded border border-zinc-700 bg-zinc-950">
                            {skillIconUrl ? (
                              <img
                                src={skillIconUrl}
                                alt={skill.name}
                                width={44}
                                height={44}
                                className="h-11 w-11 object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-mono text-[9px] text-zinc-600">
                                SKILL
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-zinc-100">{skill.name}</div>
                            <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                              {formatSkillDescription(
                                skill.descTemplate,
                                skill.descParams,
                                skillLevel,
                              )}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>

              {/* Dedicated Unique Augment Module */}
              {uniqueSpweapon ? (
                <Card className="border-amber-500/30 bg-amber-950/10">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-sm text-amber-200">
                        專屬特殊兵裝：{uniqueSpweapon.name}
                      </CardTitle>
                      <Link
                        href={`/spweapons?q=${encodeURIComponent(uniqueSpweapon.name)}`}
                        className="text-xs text-sky-400 hover:underline"
                      >
                        在兵裝圖鑑查看 →
                      </Link>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2 text-xs">
                    <div className="flex flex-wrap gap-2">
                      {uniqueSpweapon.attr1 && uniqueSpweapon.val1 > 0 ? (
                        <Badge variant="secondary">
                          {ATTR_LABELS_TW[uniqueSpweapon.attr1 as keyof typeof ATTR_LABELS_TW] ??
                            uniqueSpweapon.attr1}{" "}
                          +{uniqueSpweapon.val1}
                          {uniqueSpweapon.val1Random > 0
                            ? `~${uniqueSpweapon.val1 + uniqueSpweapon.val1Random}`
                            : ""}
                        </Badge>
                      ) : null}
                      {uniqueSpweapon.attr2 && uniqueSpweapon.val2 > 0 ? (
                        <Badge variant="secondary">
                          {ATTR_LABELS_TW[uniqueSpweapon.attr2 as keyof typeof ATTR_LABELS_TW] ??
                            uniqueSpweapon.attr2}{" "}
                          +{uniqueSpweapon.val2}
                          {uniqueSpweapon.val2Random > 0
                            ? `~${uniqueSpweapon.val2 + uniqueSpweapon.val2Random}`
                            : ""}
                        </Badge>
                      ) : null}
                    </div>
                    {uniqueSpweapon.effectSkill ? (
                      <div className="rounded border border-zinc-800/80 bg-zinc-950/60 p-2.5">
                        <div className="font-medium text-zinc-200">
                          {uniqueSpweapon.effectSkill.name}
                        </div>
                        <p className="mt-1 leading-relaxed text-zinc-400">
                          {formatSkillDescription(
                            uniqueSpweapon.effectSkill.descTemplate,
                            uniqueSpweapon.effectSkill.descParams,
                            10,
                          )}
                        </p>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              {activeVariant && activeVariant.equipSlots.length > 0 ? (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle>
                      裝備槽位、效率與高稀有度推薦裝備（{selectedVariantIdx} 破）
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {activeVariant.equipSlots.map((slot) => {
                        const recs = recommendedBySlot[slot.slot] ?? [];
                        const typeNames = slot.equipTypes
                          .map((t) => EQUIP_TYPE_FALLBACK_MAP[t]?.nameTw)
                          .filter(Boolean)
                          .slice(0, 3)
                          .join(" / ");
                        return (
                          <div
                            key={slot.slot}
                            className="flex flex-col justify-between rounded-md border border-zinc-800/80 bg-zinc-900/40 p-3 text-xs"
                          >
                            <div>
                              <div className="flex items-center justify-between font-medium text-zinc-200">
                                <span>槽位 {slot.slot}</span>
                                <span className="font-mono text-amber-300">
                                  {Math.round(slot.efficiency * 100)}%
                                </span>
                              </div>
                              <div className="mt-1 text-[11px] text-zinc-500">
                                底座 {slot.baseCount} · 預裝填 {slot.preloadCount}
                              </div>
                              {typeNames ? (
                                <div className="mt-0.5 truncate text-[11px] text-zinc-400">
                                  {typeNames}
                                </div>
                              ) : null}
                            </div>

                            {recs.length > 0 ? (
                              <div className="mt-2.5 border-t border-zinc-800/70 pt-2">
                                <div className="mb-1.5 text-[10px] text-zinc-500">熱門推薦裝備</div>
                                <div className="flex flex-wrap gap-1.5">
                                  {recs.map((eq) => {
                                    const eqIcon = getAssetUrl(eq.iconPath);
                                    return (
                                      <Link
                                        key={eq.groupId}
                                        href={`/equipments/${eq.groupId}`}
                                        title={eq.name}
                                        className={`flex h-9 w-9 items-center justify-center overflow-hidden rounded bg-zinc-950 transition-transform hover:scale-105 ${getRarityFrameClass(eq.rarity)}`}
                                      >
                                        {eqIcon ? (
                                          <img
                                            src={eqIcon}
                                            alt={eq.name}
                                            loading="lazy"
                                            className="h-8 w-8 object-contain"
                                          />
                                        ) : (
                                          <span className="text-[9px] text-zinc-500">EQ</span>
                                        )}
                                      </Link>
                                    );
                                  })}
                                </div>
                              </div>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            </TabsContent>

            {/* Tab 3: Fleet Tech */}
            <TabsContent value="tech">
              <Card>
                <CardHeader>
                  <CardTitle>艦隊科技點數</CardTitle>
                </CardHeader>
                <CardContent>
                  {ship.fleetTech ? (
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="rounded-md border border-zinc-800 bg-zinc-900/40 p-4">
                        <div className="text-xs text-zinc-500">獲得</div>
                        <div className="mt-1 font-mono text-xl font-semibold text-zinc-100">
                          +{ship.fleetTech.ptGet}
                        </div>
                      </div>
                      <div className="rounded-md border border-zinc-800 bg-zinc-900/40 p-4">
                        <div className="text-xs text-zinc-500">滿星</div>
                        <div className="mt-1 font-mono text-xl font-semibold text-amber-300">
                          +{ship.fleetTech.ptUpgrade}
                        </div>
                      </div>
                      <div className="rounded-md border border-zinc-800 bg-zinc-900/40 p-4">
                        <div className="text-xs text-zinc-500">Lv.120</div>
                        <div className="mt-1 font-mono text-xl font-semibold text-zinc-100">
                          +{ship.fleetTech.ptLevel}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">此艦船不計入艦隊科技點。</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* Tab 4: TW Voices */}
            <TabsContent value="voices">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle>台服語音台詞（{activeSkin?.name}）</CardTitle>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void handleLoadVoices()}
                      disabled={loadingVoices}
                    >
                      {loadingVoices ? "載入中..." : voices ? "重新載入" : "載入台詞"}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {voices ? (
                    <div className="max-h-80 space-y-2 overflow-y-auto pr-1 text-xs">
                      {Object.entries(voices)
                        .filter(([, val]) => typeof val === "string" && val.trim().length > 0)
                        .map(([key, val]) => (
                          <div
                            key={key}
                            className="rounded-md border border-zinc-800/70 bg-zinc-900/40 p-2.5"
                          >
                            <span className="font-mono text-[10px] text-zinc-500">{key}</span>
                            <p className="mt-0.5 leading-relaxed text-zinc-200">{String(val)}</p>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-xs text-zinc-500">
                      點擊右上角「載入台詞」即時讀取此換裝的台服繁體中文語音文本。
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
