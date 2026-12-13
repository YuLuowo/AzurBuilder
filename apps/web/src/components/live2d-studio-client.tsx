"use client";

import { Live2dViewer } from "@/components/live2d-viewer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import {
  HULL_TYPE_FALLBACK_MAP,
  RARITY_MAP,
  type SkinGalleryItem,
  getNationalityName,
} from "@azurbuilder/core";
import { ArrowUpRight, Search, Shuffle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

interface Props {
  skins: SkinGalleryItem[];
  initialSkinId: number | null;
}

export function Live2dStudioClient({ skins, initialSkinId }: Props) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedSkinId, setSelectedSkinId] = useState<number | null>(() => {
    if (initialSkinId && skins.some((s) => s.skinId === initialSkinId)) {
      return initialSkinId;
    }
    // 優先預設顯示高人氣 UR / 經典 Live2D 換裝
    const featured =
      skins.find((s) => s.shipRarity === 6) ?? skins.find((s) => s.shipRarity === 5) ?? skins[0];
    return featured?.skinId ?? null;
  });

  const activeSkin = useMemo(
    () => skins.find((s) => s.skinId === selectedSkinId) ?? skins[0] ?? null,
    [skins, selectedSkinId],
  );

  const filteredSkins = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return skins;
    return skins.filter(
      (s) =>
        s.shipName.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        String(s.skinId).includes(q),
    );
  }, [skins, search]);

  const handleSelectSkin = (skin: SkinGalleryItem) => {
    setSelectedSkinId(skin.skinId);
    router.replace(`/live2d?skinId=${skin.skinId}`, { scroll: false });
  };

  const handleRandomSkin = () => {
    if (skins.length <= 1) return;
    const pool = skins.filter((s) => s.skinId !== activeSkin?.skinId);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) handleSelectSkin(pick);
  };

  if (!activeSkin || !activeSkin.live2dUrl) {
    return (
      <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-12 text-center text-sm text-zinc-400">
        目前沒有可載入的 Live2D 模型資料，請稍後再試。
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main Interactive Stage */}
      <div className="space-y-4 lg:col-span-8">
        <Live2dViewer
          key={activeSkin.skinId}
          modelUrl={activeSkin.live2dUrl}
          skinId={activeSkin.skinId}
          shipName={activeSkin.shipName}
          skinName={activeSkin.name}
          heightClassName="h-[540px] sm:h-[600px]"
        />

        {/* Selected Skin Metadata Strip */}
        <Card className="border-zinc-800/90 bg-zinc-900/50">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge
                  variant="outline"
                  className={activeSkin.shipRarity === 6 ? "ur-badge" : undefined}
                >
                  <span className={getRarityTextClass(activeSkin.shipRarity)}>
                    {RARITY_MAP[activeSkin.shipRarity]?.shortCode}
                  </span>
                </Badge>
                <Badge variant="secondary">{getNationalityName(activeSkin.nationality)}</Badge>
                <Badge variant="secondary">
                  {HULL_TYPE_FALLBACK_MAP[activeSkin.hullType]?.nameTw}
                </Badge>
                <span className="font-mono text-[11px] text-zinc-500">
                  Skin #{activeSkin.skinId}
                </span>
              </div>
              <div className="text-base font-semibold text-zinc-100">
                {activeSkin.shipName} — 「{activeSkin.name}」
              </div>
              {activeSkin.desc && (
                <p className="text-xs leading-relaxed text-zinc-400">{activeSkin.desc}</p>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={handleRandomSkin}>
                <Shuffle className="h-3.5 w-3.5" />
                隨機換一位
              </Button>
              <Button asChild size="sm">
                <Link href={`/ships/${activeSkin.groupId}`}>
                  艦船圖鑑
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Right Skin Picker Sidebar */}
      <Card className="flex h-[680px] flex-col border-zinc-800/90 bg-zinc-900/50 lg:col-span-4">
        <div className="space-y-2.5 border-b border-zinc-800 p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-200">選擇 Live2D 換裝</span>
            <span className="font-mono text-[11px] text-zinc-500">
              {filteredSkins.length} / {skins.length}
            </span>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-zinc-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜尋艦船名或換裝名稱..."
              className="h-8 bg-zinc-950 pl-8 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
          {filteredSkins.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">找不到符合的 Live2D 換裝</div>
          ) : (
            filteredSkins.map((skin) => {
              const iconUrl = getAssetUrl(skin.iconPath);
              const isSelected = skin.skinId === activeSkin.skinId;
              return (
                <button
                  key={skin.skinId}
                  type="button"
                  onClick={() => handleSelectSkin(skin)}
                  className={`flex w-full items-center gap-2.5 rounded-md border p-2 text-left transition-colors ${
                    isSelected
                      ? "border-amber-400/60 bg-amber-400/10"
                      : "border-zinc-800/70 bg-zinc-950/60 hover:border-zinc-600 hover:bg-zinc-900"
                  }`}
                >
                  <div
                    className={`h-11 w-11 shrink-0 overflow-hidden rounded bg-zinc-900 ${getRarityFrameClass(skin.shipRarity)}`}
                  >
                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={skin.name}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-600">
                        L2D
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-semibold text-zinc-100">{skin.name}</div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                      <span className={`truncate ${getRarityTextClass(skin.shipRarity)}`}>
                        {skin.shipName}
                      </span>
                      <span className="text-zinc-600">·</span>
                      <span className="text-zinc-500">
                        {HULL_TYPE_FALLBACK_MAP[skin.hullType]?.shortCode}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </Card>
    </div>
  );
}
