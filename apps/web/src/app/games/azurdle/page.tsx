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
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="mb-6 border-b border-zinc-800 pb-5">
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Daily Ship Deduction Game
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
          Azurdle 每日猜艦娘
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          輸入任意台服艦船名稱，依據陣營、艦種、稀有度（↑/↓）、裝甲、是否可改造與圖鑑編號（↑/↓）的回饋，推理出今日目標艦船。
        </p>
      </div>

      <AzurdleClient allShips={allShips} />
    </main>
  );
}
