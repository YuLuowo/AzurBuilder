import { EquipmentDexClient, type InitialEquipFilters } from "@/components/equipment-dex-client";
import { fetchEquipments, fetchMetaEnums } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "台服裝備圖鑑",
  description:
    "查詢《碧藍航線》台服（TW）全部主炮、魚雷、戰鬥機、轟炸機、魚雷機、防空炮與設備之 +0~+13 數值、基準射速與技能。",
  alternates: { canonical: "/equipments" },
};

function firstParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export default async function EquipmentsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;
  const initialFilters: InitialEquipFilters = {
    q: firstParam(sp.q),
    type: firstParam(sp.type),
    rarity: firstParam(sp.rarity),
    nationality: firstParam(sp.nationality),
    sort: firstParam(sp.sort) || "rarity",
    order: firstParam(sp.order) || "desc",
    page: Math.max(1, Number(firstParam(sp.page)) || 1),
  };

  const apiParams = new URLSearchParams();
  if (initialFilters.q) apiParams.set("q", initialFilters.q);
  if (initialFilters.type) apiParams.set("type", initialFilters.type);
  if (initialFilters.rarity) apiParams.set("rarity", initialFilters.rarity);
  if (initialFilters.nationality) apiParams.set("nationality", initialFilters.nationality);
  apiParams.set("sort", initialFilters.sort);
  apiParams.set("order", initialFilters.order);
  apiParams.set("page", String(initialFilters.page));
  apiParams.set("pageSize", "48");

  const [meta, initialData] = await Promise.all([fetchMetaEnums(), fetchEquipments(apiParams)]);

  return (
    <EquipmentDexClient
      initialMeta={meta}
      initialData={initialData}
      initialFilters={initialFilters}
    />
  );
}
