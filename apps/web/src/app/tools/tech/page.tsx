import { FleetTechClient } from "@/components/fleet-tech-client";
import { fetchFleetTechShips } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "艦隊科技 Lv.120 屬性反查與進度追蹤",
  description:
    "查詢《碧藍航線》台服所有艦船提供的艦隊科技點與 Lv.120 永久屬性加成（航母裝填、戰列命中、炮擊、航空），支援本機進度勾選統計。",
  alternates: { canonical: "/tools/tech" },
};

export default async function FleetTechPage() {
  const ships = await fetchFleetTechShips();
  return <FleetTechClient ships={ships} />;
}
