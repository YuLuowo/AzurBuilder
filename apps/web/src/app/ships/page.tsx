import { type InitialShipFilters, ShipDexClient } from "@/components/ship-dex-client";
import { SITE_URL, fetchMetaEnums, fetchShips } from "@/lib/api";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "台服艦船圖鑑",
  description:
    "依陣營、艦種、稀有度、圖鑑分類與改造狀態篩選《碧藍航線》台服（TW）全部實裝艦船，快速查詢面板數值、技能與換裝。",
  alternates: {
    canonical: "/ships",
  },
};

function firstParam(val: string | string[] | undefined): string {
  if (Array.isArray(val)) return val[0] ?? "";
  return val ?? "";
}

export default async function ShipsPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;

  const initialFilters: InitialShipFilters = {
    q: firstParam(sp.q),
    nationality: firstParam(sp.nationality),
    hullType: firstParam(sp.hullType),
    rarity: firstParam(sp.rarity),
    handbookType: firstParam(sp.handbookType),
    hasRetrofit: firstParam(sp.hasRetrofit) === "true",
    sort: firstParam(sp.sort) || "index",
    order: firstParam(sp.order) || "asc",
    page: Math.max(1, Number(firstParam(sp.page)) || 1),
  };

  const apiParams = new URLSearchParams();
  if (initialFilters.q) apiParams.set("q", initialFilters.q);
  if (initialFilters.nationality) apiParams.set("nationality", initialFilters.nationality);
  if (initialFilters.hullType) apiParams.set("hullType", initialFilters.hullType);
  if (initialFilters.rarity) apiParams.set("rarity", initialFilters.rarity);
  if (initialFilters.handbookType) apiParams.set("handbookType", initialFilters.handbookType);
  if (initialFilters.hasRetrofit) apiParams.set("hasRetrofit", "true");
  apiParams.set("sort", initialFilters.sort);
  apiParams.set("order", initialFilters.order);
  apiParams.set("page", String(initialFilters.page));
  apiParams.set("pageSize", "48");

  const [meta, initialShips] = await Promise.all([fetchMetaEnums(), fetchShips(apiParams)]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "碧藍航線台服艦船圖鑑",
    url: `${SITE_URL}/ships`,
    inLanguage: "zh-TW",
    isPartOf: { "@type": "WebSite", name: "AzurBuilder", url: SITE_URL },
  };

  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Structured JSON-LD for SEO/GEO
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ShipDexClient
        initialMeta={meta}
        initialData={initialShips}
        initialFilters={initialFilters}
      />
    </>
  );
}
