import { ItemsClient } from "@/components/items-client";
import { fetchItems } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "道具與設計圖圖鑑 — 碧藍航線台服物資百科",
  description:
    "收錄碧藍航線台服全部 3,800+ 項道具、裝備設計圖、改造圖紙、科技箱、技能教材與心智單元資料，支援一鍵反查可掉落海域。",
};

interface ItemsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function pickStr(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function ItemsPage({ searchParams }: ItemsPageProps) {
  const sp = await searchParams;
  const q = pickStr(sp.q);
  const type = pickStr(sp.type);
  const rarity = pickStr(sp.rarity);
  const page = pickStr(sp.page) ?? "1";

  const query = new URLSearchParams();
  if (q) query.set("q", q);
  if (type) query.set("type", type);
  if (rarity) query.set("rarity", rarity);
  query.set("page", page);
  query.set("pageSize", "48");

  const data = await fetchItems(query);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-2 border-b border-zinc-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
            Items & Blueprints Dex
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
            道具與設計圖圖鑑
          </h1>
          <p className="mt-1.5 text-sm text-zinc-400">
            收錄台服裝備設計圖、改造圖紙、科技箱、技能教材與活動物資；點擊任意道具即可反查所有掉落關卡。
          </p>
        </div>
        {data && (
          <div className="text-xs text-zinc-500">
            共 <span className="font-semibold text-zinc-200">{data.total.toLocaleString()}</span>{" "}
            項道具
          </div>
        )}
      </div>

      <ItemsClient
        initialData={data}
        initialFilters={{
          q: q ?? "",
          type: type ?? "",
          rarity: rarity ?? "",
          page: Number(page) || 1,
        }}
      />
    </main>
  );
}
