import { ShipDetailClient } from "@/components/ship-detail-client";
import { SITE_URL, fetchShipDetail } from "@/lib/api";
import { HULL_TYPE_FALLBACK_MAP, RARITY_MAP, getNationalityName } from "@azurbuilder/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export async function generateMetadata(props: {
  params: Promise<{ groupId: string }>;
}): Promise<Metadata> {
  const { groupId } = await props.params;
  const numericId = Number(groupId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    return { title: "找不到艦船" };
  }

  const ship = await fetchShipDetail(numericId);
  if (!ship) {
    return { title: "找不到艦船" };
  }

  const hullName = HULL_TYPE_FALLBACK_MAP[ship.hullType]?.nameTw ?? "";
  const rarityInfo = RARITY_MAP[ship.rarity];
  const nationName = getNationalityName(ship.nationality);

  return {
    title: `${ship.name}（${hullName} · ${rarityInfo?.shortCode ?? ""}）`,
    description: `《碧藍航線》台服 ${ship.name}（${nationName} ${hullName}，${rarityInfo?.nameTw ?? ""}）Lv.1–125 面板數值計算、突破武器效率、Lv.1–10 技能、換裝立繪與艦隊科技資料。`,
    alternates: {
      canonical: `/ships/${ship.groupId}`,
    },
    openGraph: {
      title: `${ship.name} — 碧藍航線台服艦船圖鑑 | AzurBuilder`,
      description: `${nationName} ${hullName} ${ship.name} 的台服完整數值、技能、換裝與語音資料。`,
      url: `${SITE_URL}/ships/${ship.groupId}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${ship.name}（${hullName} · ${rarityInfo?.shortCode ?? ""}）| AzurBuilder`,
      description: `${nationName} ${hullName} ${ship.name} Lv.1–125 面板數值與技能圖鑑`,
    },
  };
}

export default async function ShipDetailPage(props: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await props.params;
  const numericId = Number(groupId);
  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }

  const ship = await fetchShipDetail(numericId);
  if (!ship) {
    notFound();
  }

  const hullName = HULL_TYPE_FALLBACK_MAP[ship.hullType]?.nameTw ?? "";
  const nationName = getNationalityName(ship.nationality);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "首頁", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "艦船圖鑑", item: `${SITE_URL}/ships` },
          {
            "@type": "ListItem",
            position: 3,
            name: ship.name,
            item: `${SITE_URL}/ships/${ship.groupId}`,
          },
        ],
      },
      {
        "@type": "Article",
        headline: `${ship.name} — 碧藍航線台服艦船資料`,
        description: `${nationName} ${hullName} ${ship.name} 的數值、技能、突破裝備槽與艦隊科技資料。`,
        inLanguage: "zh-TW",
        author: { "@type": "Organization", name: "AzurBuilder" },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Structured JSON-LD for SEO/GEO
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ShipDetailClient ship={ship} />
    </>
  );
}
