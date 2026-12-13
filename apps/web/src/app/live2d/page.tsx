import { Live2dStudioClient } from "@/components/live2d-studio-client";
import { fetchSkinsGallery } from "@/lib/api";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Live2D 互動預覽室 — 碧藍航線台服換裝即時互動播放",
  description:
    "線上即時互動預覽 165+ 款《碧藍航線》台服 Live2D 換裝！支援視線跟隨、點擊熱區互動、完整動作觸發、台服繁體中文語音台詞同步字幕、縮放拖曳與全螢幕檢視。",
  alternates: { canonical: "/live2d" },
};

interface Live2dPageProps {
  searchParams: Promise<{ skinId?: string }>;
}

export default async function Live2dPage({ searchParams }: Live2dPageProps) {
  const sp = await searchParams;
  const initialSkinId = sp.skinId ? Number(sp.skinId) : null;

  const data = await fetchSkinsGallery(
    new URLSearchParams({
      hasLive2d: "true",
      page: "1",
      pageSize: "250",
    }),
  );

  const skins = (data?.items ?? []).filter((s) => Boolean(s.live2dUrl));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-2 border-b border-zinc-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
            Interactive Live2D Studio
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
            Live2D 互動預覽室
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            直接在瀏覽器互動預覽台服 Live2D
            換裝——支援游標視線跟隨、身體／摸頭點擊熱區、全套動作播放與台服繁中台詞同步字幕。
          </p>
        </div>
        <div className="text-xs text-zinc-500">
          已收錄可互動模型 <span className="font-semibold text-zinc-200">{skins.length}</span> 款
        </div>
      </div>

      <Live2dStudioClient
        skins={skins}
        initialSkinId={Number.isFinite(initialSkinId) ? initialSkinId : null}
      />
    </main>
  );
}
