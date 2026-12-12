"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import {
  ATTR_LABELS_TW,
  type AttrKey,
  EQUIP_TYPE_FALLBACK_MAP,
  type EquipmentDetailDto,
  HULL_TYPE_FALLBACK_MAP,
  RARITY_MAP,
  formatSkillDescription,
  getNationalityName,
} from "@azurbuilder/core";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

interface Props {
  equipment: EquipmentDetailDto;
}

export function EquipmentDetailClient({ equipment }: Props) {
  const maxIdx = Math.max(0, equipment.levels.length - 1);
  const [levelIdx, setLevelIdx] = useState(maxIdx);

  const activeLevel = equipment.levels[levelIdx] ?? equipment.levels[0];
  const iconUrl = getAssetUrl(equipment.iconPath);
  const rarityInfo = RARITY_MAP[equipment.rarity];
  const typeInfo = EQUIP_TYPE_FALLBACK_MAP[equipment.type];

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-zinc-500">
        <Link
          href="/equipments"
          className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          裝備圖鑑
        </Link>
        <span>/</span>
        <span className="text-zinc-300">{equipment.name}</span>
      </nav>

      {/* Header */}
      <div className="flex flex-col gap-4 rounded-lg border border-zinc-800/90 bg-zinc-950/75 p-5 sm:flex-row sm:items-center">
        <div
          className={`h-16 w-16 shrink-0 overflow-hidden rounded-md bg-zinc-900 p-1 ${getRarityFrameClass(equipment.rarity)}`}
        >
          {iconUrl ? (
            <img
              src={iconUrl}
              alt={equipment.name}
              width={64}
              height={64}
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center font-mono text-xs text-zinc-600">
              EQ
            </div>
          )}
        </div>
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="outline" className={equipment.rarity === 6 ? "ur-badge" : undefined}>
              <span className={getRarityTextClass(equipment.rarity)}>
                {rarityInfo?.shortCode} · {rarityInfo?.nameTw}
              </span>
            </Badge>
            <Badge variant="secondary">{typeInfo?.nameTw ?? `類型 ${equipment.type}`}</Badge>
            <Badge variant="secondary">{getNationalityName(equipment.nationality)}</Badge>
            <Badge variant="secondary">T{equipment.tech}</Badge>
            {equipment.speciality ? <Badge variant="gold">{equipment.speciality}</Badge> : null}
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">{equipment.name}</h1>
          {equipment.desc ? <p className="text-xs text-zinc-400">{equipment.desc}</p> : null}
        </div>
      </div>

      {/* Interactive +0 ~ +13 Slider */}
      {activeLevel ? (
        <Card>
          <CardHeader className="pb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>強化等級試算（+0 ~ {equipment.maxEnhanceLabel}）</CardTitle>
              <span className="font-mono text-sm font-semibold text-amber-300">
                {activeLevel.enhanceLabel}
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            {maxIdx > 0 ? (
              <div className="space-y-2">
                <Slider
                  min={0}
                  max={maxIdx}
                  step={1}
                  value={[levelIdx]}
                  onValueChange={(vals) => setLevelIdx(vals[0] ?? maxIdx)}
                />
                <div className="flex flex-wrap gap-1.5">
                  {[0, Math.min(10, maxIdx), maxIdx]
                    .filter((v, i, arr) => arr.indexOf(v) === i)
                    .map((idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setLevelIdx(idx)}
                        className={`cursor-pointer rounded border px-2 py-0.5 font-mono text-[11px] ${
                          levelIdx === idx
                            ? "border-zinc-500 bg-zinc-800 text-zinc-100"
                            : "border-zinc-800 bg-zinc-950 text-zinc-400"
                        }`}
                      >
                        {equipment.levels[idx]?.enhanceLabel}
                      </button>
                    ))}
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {Object.entries(activeLevel.attrs).map(([key, val]) => (
                <div key={key} className="rounded-md border border-zinc-800 bg-zinc-900/40 p-3">
                  <div className="text-[11px] text-zinc-500">
                    {ATTR_LABELS_TW[key as AttrKey] ?? key}
                  </div>
                  <div className="mt-0.5 font-mono text-lg font-semibold text-zinc-100">+{val}</div>
                </div>
              ))}
              {activeLevel.damageText ? (
                <div className="rounded-md border border-zinc-800 bg-zinc-900/40 p-3">
                  <div className="text-[11px] text-zinc-500">單輪傷害</div>
                  <div className="mt-0.5 font-mono text-lg font-semibold text-amber-300">
                    {activeLevel.damageText.replace(/<\[WAVE\]>/gi, "/波")}
                  </div>
                </div>
              ) : null}
              {activeLevel.reloadSec ? (
                <div className="rounded-md border border-zinc-800 bg-zinc-900/40 p-3">
                  <div className="text-[11px] text-zinc-500">基準射速（100裝填）</div>
                  <div className="mt-0.5 font-mono text-lg font-semibold text-zinc-100">
                    {activeLevel.reloadSec}s
                  </div>
                </div>
              ) : null}
              {activeLevel.antiSiren > 0 ? (
                <div className="rounded-md border border-zinc-800 bg-zinc-900/40 p-3">
                  <div className="text-[11px] text-zinc-500">對塞壬作戰補正</div>
                  <div className="mt-0.5 font-mono text-lg font-semibold text-emerald-300">
                    +
                    {activeLevel.antiSiren >= 100
                      ? activeLevel.antiSiren / 100
                      : activeLevel.antiSiren}
                    %
                  </div>
                </div>
              ) : null}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Equipment Skills */}
      {equipment.skills.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>裝備技能</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {equipment.skills.map((skill) => (
              <div
                key={skill.skillId}
                className="rounded-md border border-zinc-800 bg-zinc-900/40 p-3.5"
              >
                <div className="text-sm font-medium text-zinc-100">{skill.name}</div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                  {formatSkillDescription(skill.descTemplate, skill.descParams, 10)}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Hull Restrictions */}
      {equipment.partMain.length > 0 || equipment.partSub.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>可裝備艦種</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1.5">
            {Array.from(new Set([...equipment.partMain, ...equipment.partSub])).map((hull) => (
              <Badge key={hull} variant="secondary">
                {HULL_TYPE_FALLBACK_MAP[hull]?.nameTw ?? `艦種 ${hull}`}
              </Badge>
            ))}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
