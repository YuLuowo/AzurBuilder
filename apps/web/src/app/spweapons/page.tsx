import { SpweaponsClient } from "@/components/spweapons-client";
import { fetchSpweapons } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "台服特殊兵裝（專武）圖鑑",
  description:
    "查詢《碧藍航線》台服全部角色專屬特殊兵裝與通用兵裝屬性、隨機上限與專屬技能強化效果。",
  alternates: { canonical: "/spweapons" },
};

export default async function SpweaponsPage() {
  const initialData = await fetchSpweapons(new URLSearchParams({ page: "1", pageSize: "36" }));
  return <SpweaponsClient initialData={initialData} />;
}
