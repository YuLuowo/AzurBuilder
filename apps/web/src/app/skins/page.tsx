import { SkinsGalleryClient } from "@/components/skins-gallery-client";
import { fetchSkinsGallery, searchSkinVoices } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "換裝立繪畫廊與台詞搜尋 — Live2D / 動態 / 誓約 / 聽台詞找老婆",
  description:
    "瀏覽碧藍航線台服全部 2,400+ 款換裝立繪，支援 Live2D、動態立繪、L2D+、誓約、同畫師與同聲優篩選，並內建台服繁體中文語音台詞全文搜尋（「聽台詞找老婆」）。",
  alternates: { canonical: "/skins" },
};

interface SkinsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function pickStr(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function SkinsPage({ searchParams }: SkinsPageProps) {
  const sp = await searchParams;
  const tab = pickStr(sp.tab) === "voices" ? "voices" : "gallery";
  const q = pickStr(sp.q) ?? "";
  const tag = pickStr(sp.tag) ?? "";
  const hasLive2d = pickStr(sp.hasLive2d) === "true";
  const illustratorId = pickStr(sp.illustratorId) ?? "";
  const voiceActorId = pickStr(sp.voiceActorId) ?? "";
  const page = pickStr(sp.page) ?? "1";

  const galleryQs = new URLSearchParams({
    page: tab === "gallery" ? page : "1",
    pageSize: "36",
    nonDefaultOnly: "true",
  });
  if (tab === "gallery" && q) galleryQs.set("q", q);
  if (tag) galleryQs.set("tag", tag);
  if (hasLive2d) galleryQs.set("hasLive2d", "true");
  if (illustratorId) galleryQs.set("illustratorId", illustratorId);
  if (voiceActorId) galleryQs.set("voiceActorId", voiceActorId);

  const voiceQs = new URLSearchParams({
    q: tab === "voices" ? q : "",
    page: tab === "voices" ? page : "1",
    pageSize: "30",
  });

  const [galleryData, voiceData] = await Promise.all([
    fetchSkinsGallery(galleryQs),
    tab === "voices" && q ? searchSkinVoices(voiceQs) : Promise.resolve(null),
  ]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-2 border-b border-zinc-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
            Skin Gallery & Voice Full-Text Search
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
            換裝立繪畫廊 &amp; 台詞搜尋
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            篩選台服
            Live2D、動態立繪、L2D+、誓約與同畫師／同聲優作品，或直接用台詞反查是哪位艦船說的話。
          </p>
        </div>
        {galleryData && tab === "gallery" && (
          <div className="text-xs text-zinc-500">
            共{" "}
            <span className="font-semibold text-zinc-200">
              {galleryData.total.toLocaleString()}
            </span>{" "}
            款換裝
          </div>
        )}
      </div>

      <SkinsGalleryClient
        initialTab={tab}
        initialGallery={galleryData}
        initialVoices={voiceData}
        initialFilters={{
          q,
          tag,
          hasLive2d,
          illustratorId,
          voiceActorId,
          page: Number(page) || 1,
        }}
      />
    </main>
  );
}
