import { CompareEhpClient } from "@/components/compare-ehp-client";
import { fetchAllShipsCompact, fetchShipRankings } from "@/lib/api";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "艦船並排比較器與 eHP 有效耐久排行榜",
  description:
    "碧藍航線台服艦船並排面板比較器（支援 2~4 艘 Lv.1–125 數值與武器效率對照）與官方命中閃避公式有效耐久（eHP）及各屬性排行榜。",
  alternates: { canonical: "/tools/compare" },
};

export default async function ComparePage() {
  const [allShips, initialRankings] = await Promise.all([
    fetchAllShipsCompact(),
    fetchShipRankings(
      new URLSearchParams({ sort: "ehp", level: "125", intimacy: "love", limit: "50" }),
    ),
  ]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 border-b border-zinc-800 pb-5">
        <p className="text-xs font-medium uppercase tracking-widest text-zinc-500">
          Ship Comparator & eHP Leaderboard
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-100 sm:text-3xl">
          艦船並排比較與 eHP 排行
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          同時比較 2~4
          艘台服艦船的實戰面板、武器效率與承傷能力，或依艦種即時計算有效耐久（eHP）與各屬性 Top 50
          排行。
        </p>
      </div>

      <CompareEhpClient allShips={allShips} initialRankings={initialRankings} />
    </main>
  );
}
