"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import {
  HULL_TYPE_FALLBACK_MAP,
  type PaginatedResponse,
  RARITY_MAP,
  SKIN_TAG_MAP,
  type SkinGalleryItem,
  type VoiceSearchHit,
  getNationalityName,
} from "@azurbuilder/core";
import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface Props {
  initialTab: "gallery" | "voices";
  initialGallery: PaginatedResponse<SkinGalleryItem> | null;
  initialVoices: PaginatedResponse<VoiceSearchHit> | null;
  initialFilters: {
    q: string;
    tag: string;
    hasLive2d?: boolean;
    illustratorId: string;
    voiceActorId: string;
    page: number;
  };
}

const TAG_CHIPS = [
  { code: "", label: "全部換裝" },
  { code: "1", label: "Live2D" },
  { code: "4", label: "動態立繪" },
  { code: "9", label: "L2D+" },
  { code: "7", label: "誓約" },
  { code: "11", label: "雙人 / 互動" },
  { code: "2", label: "背景特效" },
];

const VOICE_KEY_LABELS: Record<string, string> = {
  profile: "自我介紹",
  unlock: "獲得",
  detail: "詳情查看",
  main_1: "主畫面 1",
  main_2: "主畫面 2",
  main_3: "主畫面 3",
  touch: "普通觸摸",
  touch2: "特殊觸摸",
  headtouch: "摸頭",
  mission: "任務提醒",
  mission_complete: "任務完成",
  mail: "郵件提醒",
  home: "回港",
  login: "登入",
  propose: "誓約",
  feeling1: "失望",
  feeling2: "陌生",
  feeling3: "友好",
  feeling4: "喜歡",
  feeling5: "愛",
  battle: "出擊",
  mvp: "MVP",
  lose: "敗北",
  skill: "技能發動",
  hp_warning: "血量告急",
};

function highlightMatch(text: string, query: string) {
  if (!query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, idx) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark key={`${idx}-${part}`} className="rounded bg-amber-400/25 px-0.5 text-amber-200">
        {part}
      </mark>
    ) : (
      <span key={`${idx}-${part}`}>{part}</span>
    ),
  );
}

export function SkinsGalleryClient({
  initialTab,
  initialGallery,
  initialVoices,
  initialFilters,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [galleryInput, setGalleryInput] = useState(
    initialTab === "gallery" ? initialFilters.q : "",
  );
  const [voiceInput, setVoiceInput] = useState(initialTab === "voices" ? initialFilters.q : "");
  const [lightboxSkin, setLightboxSkin] = useState<SkinGalleryItem | null>(null);

  const navigateGallery = (next: Partial<typeof initialFilters>) => {
    const merged = { ...initialFilters, ...next, page: next.page ?? 1 };
    const qs = new URLSearchParams();
    if (merged.q.trim()) qs.set("q", merged.q.trim());
    if (merged.tag) qs.set("tag", merged.tag);
    if (merged.hasLive2d) qs.set("hasLive2d", "true");
    if (merged.illustratorId) qs.set("illustratorId", merged.illustratorId);
    if (merged.voiceActorId) qs.set("voiceActorId", merged.voiceActorId);
    if (merged.page > 1) qs.set("page", String(merged.page));

    startTransition(() => {
      const str = qs.toString();
      router.push(str ? `/skins?${str}` : "/skins");
    });
  };

  const navigateVoices = (q: string, page = 1) => {
    const qs = new URLSearchParams({ tab: "voices" });
    if (q.trim()) qs.set("q", q.trim());
    if (page > 1) qs.set("page", String(page));
    startTransition(() => {
      router.push(`/skins?${qs.toString()}`);
    });
  };

  const skins = initialGallery?.items ?? [];
  const voiceHits = initialVoices?.items ?? [];

  return (
    <>
      <Tabs
        defaultValue={initialTab}
        onValueChange={(val) => {
          if (val === "voices") {
            navigateVoices(voiceInput, 1);
          } else {
            navigateGallery({ q: galleryInput, page: 1 });
          }
        }}
        className="space-y-6"
      >
        <TabsList className="bg-zinc-900/90">
          <TabsTrigger value="gallery">換裝立繪畫廊</TabsTrigger>
          <TabsTrigger value="voices">台詞全文搜尋（聽台詞找老婆）</TabsTrigger>
        </TabsList>

        {/* TAB 1: SKIN GALLERY */}
        <TabsContent value="gallery" className="space-y-5">
          <Card className="border-zinc-800 bg-zinc-900/60">
            <CardContent className="space-y-3.5 p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigateGallery({ q: galleryInput, page: 1 });
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <Input
                  value={galleryInput}
                  onChange={(e) => setGalleryInput(e.target.value)}
                  placeholder="搜尋船名、換裝名稱或主題關鍵字（例：泳裝、禮服、女僕、企業、紐澤西）..."
                  className="h-9 flex-1 bg-zinc-950/70 text-sm"
                />
                <div className="flex gap-2">
                  <Button type="submit" size="sm" disabled={isPending}>
                    搜尋換裝
                  </Button>
                  {(initialFilters.q ||
                    initialFilters.tag ||
                    initialFilters.hasLive2d ||
                    initialFilters.illustratorId ||
                    initialFilters.voiceActorId) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setGalleryInput("");
                        navigateGallery({
                          q: "",
                          tag: "",
                          hasLive2d: false,
                          illustratorId: "",
                          voiceActorId: "",
                          page: 1,
                        });
                      }}
                    >
                      重設
                    </Button>
                  )}
                </div>
              </form>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-xs text-zinc-500">換裝標籤</span>
                {TAG_CHIPS.map((t) => {
                  const active = !initialFilters.hasLive2d && initialFilters.tag === t.code;
                  return (
                    <button
                      key={t.code || "all"}
                      type="button"
                      onClick={() => navigateGallery({ tag: t.code, hasLive2d: false, page: 1 })}
                      className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                        active
                          ? "border-zinc-400 bg-zinc-100 font-medium text-zinc-950"
                          : "border-zinc-800 bg-zinc-950/60 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    navigateGallery({
                      hasLive2d: !initialFilters.hasLive2d,
                      tag: "",
                      page: 1,
                    })
                  }
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                    initialFilters.hasLive2d
                      ? "border-amber-400 bg-amber-400 text-zinc-950"
                      : "border-amber-500/40 bg-amber-500/10 text-amber-300 hover:border-amber-400"
                  }`}
                >
                  可互動 Live2D ▶
                </button>
              </div>

              {(initialFilters.illustratorId || initialFilters.voiceActorId) && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {initialFilters.illustratorId && (
                    <Badge variant="gold" className="gap-1.5">
                      篩選畫師 #{initialFilters.illustratorId}
                      <button
                        type="button"
                        onClick={() => navigateGallery({ illustratorId: "", page: 1 })}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  )}
                  {initialFilters.voiceActorId && (
                    <Badge variant="gold" className="gap-1.5">
                      篩選聲優 #{initialFilters.voiceActorId}
                      <button
                        type="button"
                        onClick={() => navigateGallery({ voiceActorId: "", page: 1 })}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {skins.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-12 text-center text-sm text-zinc-400">
              找不到符合條件的換裝立繪。
            </div>
          ) : (
            <div
              className={`grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 ${isPending ? "opacity-60" : ""}`}
            >
              {skins.map((skin) => {
                const paintingUrl = getAssetUrl(skin.paintingPath ?? skin.iconPath);
                const hasL2d = skin.tags.includes(1);
                const hasL2dPlus = skin.tags.includes(9);
                const hasDynamic = skin.tags.includes(4);
                const hasOath = skin.tags.includes(7);

                return (
                  <button
                    key={skin.skinId}
                    type="button"
                    onClick={() => setLightboxSkin(skin)}
                    className={`group flex flex-col overflow-hidden rounded-lg bg-zinc-900/60 text-left transition-all hover:-translate-y-0.5 hover:bg-zinc-900 ${getRarityFrameClass(skin.shipRarity)}`}
                  >
                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#0c0c0f]">
                      {paintingUrl ? (
                        <img
                          src={paintingUrl}
                          alt={`${skin.shipName} - ${skin.name}`}
                          loading="lazy"
                          className="h-full w-full object-contain object-center p-1.5 transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-zinc-600">
                          無立繪
                        </div>
                      )}
                      <div className="absolute top-1.5 left-1.5 flex flex-wrap gap-1">
                        {skin.live2dUrl && (
                          <span className="rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-bold text-zinc-950">
                            可互動 ▶
                          </span>
                        )}
                        {hasL2dPlus && (
                          <span className="rounded bg-rose-500/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            L2D+
                          </span>
                        )}
                        {hasL2d && !hasL2dPlus && (
                          <span className="rounded bg-amber-400/90 px-1.5 py-0.5 text-[9px] font-bold text-zinc-950">
                            L2D
                          </span>
                        )}
                        {hasDynamic && (
                          <span className="rounded bg-sky-500/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            動態
                          </span>
                        )}
                        {hasOath && (
                          <span className="rounded bg-pink-500/90 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            誓約
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="p-2.5">
                      <div className="truncate text-xs font-semibold text-zinc-100">
                        {skin.name}
                      </div>
                      <div
                        className={`mt-0.5 truncate text-[11px] ${getRarityTextClass(skin.shipRarity)}`}
                      >
                        {skin.shipName}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {initialGallery && initialGallery.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={initialFilters.page <= 1 || isPending}
                onClick={() => navigateGallery({ page: initialFilters.page - 1 })}
              >
                上一頁
              </Button>
              <span className="px-3 text-xs text-zinc-400 tabular-nums">
                第 {initialFilters.page} / {initialGallery.totalPages} 頁
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={initialFilters.page >= initialGallery.totalPages || isPending}
                onClick={() => navigateGallery({ page: initialFilters.page + 1 })}
              >
                下一頁
              </Button>
            </div>
          )}
        </TabsContent>

        {/* TAB 2: VOICE FULL-TEXT SEARCH */}
        <TabsContent value="voices" className="space-y-5">
          <Card className="border-zinc-800 bg-zinc-900/60">
            <CardContent className="space-y-3 p-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  navigateVoices(voiceInput, 1);
                }}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <Input
                  value={voiceInput}
                  onChange={(e) => setVoiceInput(e.target.value)}
                  placeholder="輸入台服繁中語音台詞片段（例：紅茶、大笨蛋、約定、指揮官、蛋糕）..."
                  className="h-9 flex-1 bg-zinc-950/70 text-sm"
                />
                <Button type="submit" size="sm" disabled={isPending || !voiceInput.trim()}>
                  搜尋台詞
                </Button>
              </form>

              <div className="flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">
                <span>試試搜尋：</span>
                {["紅茶", "大笨蛋", "甜點", "指揮官大人", "海風", "誓約"].map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => {
                      setVoiceInput(kw);
                      navigateVoices(kw, 1);
                    }}
                    className="rounded border border-zinc-800 bg-zinc-950/60 px-2 py-0.5 text-zinc-300 hover:border-zinc-600 hover:text-zinc-100"
                  >
                    {kw}
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {!initialFilters.q ? (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-12 text-center text-sm text-zinc-400">
              輸入任何一段記得的台詞關鍵字，系統將立即從台服 2,462
              組換裝語音中找出對應的艦船與台詞上下文。
            </div>
          ) : voiceHits.length === 0 ? (
            <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-12 text-center text-sm text-zinc-400">
              找不到包含「{initialFilters.q}」的台服語音台詞，建議縮短關鍵字再試試。
            </div>
          ) : (
            <div className={`space-y-2.5 ${isPending ? "opacity-60" : ""}`}>
              <div className="text-xs text-zinc-500">
                共找到{" "}
                <span className="font-semibold text-zinc-200">{initialVoices?.total ?? 0}</span>{" "}
                組換裝語音包含「{initialFilters.q}」
              </div>
              {voiceHits.map((hit) => {
                const iconUrl = getAssetUrl(hit.iconPath);
                const triggerLabel = VOICE_KEY_LABELS[hit.lineKey] ?? hit.lineKey;
                return (
                  <Link
                    key={`${hit.skinId}-${hit.lineKey}`}
                    href={`/ships/${hit.groupId}`}
                    className="flex gap-3 rounded-lg border border-zinc-800/80 bg-zinc-900/50 p-3.5 transition-colors hover:border-zinc-600"
                  >
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-zinc-700 bg-zinc-950">
                      {iconUrl && (
                        <img
                          src={iconUrl}
                          alt={hit.shipName}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-100">{hit.shipName}</span>
                        <span className="text-xs text-zinc-400">「{hit.skinName}」</span>
                        <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                          {triggerLabel}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-300">
                        {highlightMatch(hit.text.replace(/\|nil$/gi, "").trim(), initialFilters.q)}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {initialVoices && initialVoices.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                disabled={initialFilters.page <= 1 || isPending}
                onClick={() => navigateVoices(initialFilters.q, initialFilters.page - 1)}
              >
                上一頁
              </Button>
              <span className="px-3 text-xs text-zinc-400 tabular-nums">
                第 {initialFilters.page} / {initialVoices.totalPages} 頁
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={initialFilters.page >= initialVoices.totalPages || isPending}
                onClick={() => navigateVoices(initialFilters.q, initialFilters.page + 1)}
              >
                下一頁
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Lightbox Modal */}
      {lightboxSkin && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setLightboxSkin(null)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setLightboxSkin(null);
          }}
        >
          <dialog
            open
            className="relative m-0 grid max-h-[90vh] w-full max-w-4xl gap-5 overflow-y-auto rounded-xl border border-zinc-800 bg-zinc-950 p-5 text-zinc-100 md:grid-cols-[1.35fr_1fr]"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="關閉預覽"
              onClick={() => setLightboxSkin(null)}
              className="absolute top-3 right-3 rounded-md p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex min-h-[340px] items-center justify-center rounded-lg border border-zinc-800 bg-[#0a0a0d] p-3">
              {getAssetUrl(lightboxSkin.paintingPath) ? (
                <img
                  src={getAssetUrl(lightboxSkin.paintingPath) ?? ""}
                  alt={lightboxSkin.name}
                  className="max-h-[70vh] w-auto object-contain"
                />
              ) : (
                <span className="text-xs text-zinc-500">無立繪資源</span>
              )}
            </div>

            <div className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline">
                      <span className={getRarityTextClass(lightboxSkin.shipRarity)}>
                        {RARITY_MAP[lightboxSkin.shipRarity]?.shortCode}
                      </span>
                    </Badge>
                    <Badge variant="secondary">
                      {getNationalityName(lightboxSkin.nationality)}
                    </Badge>
                    <Badge variant="secondary">
                      {HULL_TYPE_FALLBACK_MAP[lightboxSkin.hullType]?.nameTw}
                    </Badge>
                  </div>
                  <h2 className="mt-2 text-xl font-bold text-zinc-100">{lightboxSkin.name}</h2>
                  <p
                    className={`text-sm font-medium ${getRarityTextClass(lightboxSkin.shipRarity)}`}
                  >
                    {lightboxSkin.shipName}
                  </p>
                </div>

                {lightboxSkin.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {lightboxSkin.tags.map((t) => (
                      <Badge key={t} variant="secondary" className="text-[11px]">
                        {SKIN_TAG_MAP[t] ?? `標籤 ${t}`}
                      </Badge>
                    ))}
                  </div>
                )}

                {lightboxSkin.desc && (
                  <p className="rounded-md border border-zinc-800/80 bg-zinc-900/50 p-3 text-xs leading-relaxed text-zinc-300">
                    {lightboxSkin.desc}
                  </p>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {lightboxSkin.illustratorId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const id = String(lightboxSkin.illustratorId);
                        setLightboxSkin(null);
                        navigateGallery({ illustratorId: id, voiceActorId: "", page: 1 });
                      }}
                    >
                      看同畫師作品 (#{lightboxSkin.illustratorId})
                    </Button>
                  )}
                  {lightboxSkin.voiceActorId && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const id = String(lightboxSkin.voiceActorId);
                        setLightboxSkin(null);
                        navigateGallery({ voiceActorId: id, illustratorId: "", page: 1 });
                      }}
                    >
                      看同聲優作品 (#{lightboxSkin.voiceActorId})
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-2 border-t border-zinc-800 pt-3">
                {lightboxSkin.live2dUrl ? (
                  <Button
                    asChild
                    className="w-full bg-amber-400 text-zinc-950 hover:bg-amber-300"
                    size="sm"
                  >
                    <Link href={`/live2d?skinId=${lightboxSkin.skinId}`}>
                      ▶ 啟動 Live2D 互動預覽室
                    </Link>
                  </Button>
                ) : null}
                <Button
                  asChild
                  variant={lightboxSkin.live2dUrl ? "outline" : "default"}
                  className="w-full"
                  size="sm"
                >
                  <Link href={`/ships/${lightboxSkin.groupId}`}>
                    前往 {lightboxSkin.shipName} 完整圖鑑 →
                  </Link>
                </Button>
              </div>
            </div>
          </dialog>
        </div>
      )}
    </>
  );
}
