import { AzurdleClient } from "@/components/azurdle-client";
import { fetchAllShipsCompact } from "@/lib/api";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Azurdle 每日猜艦娘 — 碧藍航線台服艦船推理小遊戲",
  description:
    "每日一題碧藍航線台服猜艦娘挑戰（Azurdle）！從陣營、艦種、稀有度、裝甲類型、改造與圖鑑編號線索推理出今日艦船，支援無雷戰績複製分享到 Discord 與無限練習模式。",
  alternates: { canonical: "/games/azurdle" },
};

export default async function AzurdlePage() {
  const allShips = await fetchAllShipsCompact();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Azurdle 每日猜艦娘</h1>
          <p className="mt-1 text-xs text-zinc-400">
            輸入任意台服艦船名稱，依據陣營、艦種、稀有度（↑/↓）、裝甲、是否可改造與圖鑑編號（↑/↓）推理出今日目標艦船
          </p>
        </div>
      </div>

      <AzurdleClient allShips={allShips} />
    </div>
  );
}
