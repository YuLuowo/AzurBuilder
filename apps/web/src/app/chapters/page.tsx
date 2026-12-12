import { ChaptersClient } from "@/components/chapters-client";
import { fetchChapters } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "關卡掉落表 — 台服主線・困難・活動打撈與鎖油查詢",
  description:
    "碧藍航線台服全主線（1-1 ~ 15-4）、困難海域與活動關卡掉落表，支援依艦船名稱（如赤城、碉堡山、紐奧良）與裝備設計圖反查打撈點、道中/Boss 鎖油與制空需求。",
};

interface ChaptersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function pickStr(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function ChaptersPage({ searchParams }: ChaptersPageProps) {
  const sp = await searchParams;
  const q = pickStr(sp.q);
  const shipGroupId = pickStr(sp.shipGroupId);
  const itemId = pickStr(sp.itemId);
  const rawCategory = pickStr(sp.category);
  const mapId = pickStr(sp.mapId);
  const page = pickStr(sp.page) ?? "1";

  // 若無關鍵字/指定艦船/指定道具篩選，預設先看主線普通關卡（1-1 起）
  const category = rawCategory ?? (!q && !shipGroupId && !itemId ? "normal" : undefined);

  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (category) query.set("category", category);
  if (mapId) query.set("mapId", mapId);
  if (shipGroupId) query.set("shipGroupId", shipGroupId);
  if (itemId) query.set("itemId", itemId);
  query.set("page", page);
  query.set("pageSize", "24");

  const data = await fetchChapters(query);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-2 border-b border-zinc-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
            Stage Drops & Oil Caps
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
            關卡掉落表
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            台服主線、困難與活動海域掉落資料庫——輸入「3-4」、「赤城」、「碉堡山」或裝備設計圖名稱即可立即反查打撈海域與鎖油上限。
          </p>
        </div>
        {data && (
          <div className="text-xs text-zinc-500">
            符合條件共 <span className="font-semibold text-zinc-200">{data.total}</span> 個關卡
          </div>
        )}
      </div>

      <ChaptersClient
        initialData={data}
        initialFilters={{
          q: q ?? "",
          category: category ?? "",
          mapId: mapId ?? "",
          shipGroupId: shipGroupId ?? "",
          itemId: itemId ?? "",
          page: Number(page) || 1,
        }}
      />
    </main>
  );
}
