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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">道具與設計圖圖鑑</h1>
          <p className="mt-1 text-xs text-zinc-400">
            收錄台服裝備設計圖、改造圖紙、科技箱、技能教材與活動物資；點擊任意道具即可反查所有掉落關卡
          </p>
        </div>
        {data && (
          <div className="font-mono text-xs text-zinc-400">
            共 <span className="font-semibold text-zinc-100">{data.total.toLocaleString()}</span> 項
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
    </div>
  );
}
