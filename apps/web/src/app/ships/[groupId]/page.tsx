import { ShipDetailClient } from "@/components/ship-detail-client";
import {
  SITE_URL,
  fetchChapters,
  fetchEquipments,
  fetchShipDetail,
  fetchSpweapons,
} from "@/lib/api";
import {
  type EquipmentListItem,
  HULL_TYPE_FALLBACK_MAP,
  RARITY_MAP,
  getNationalityName,
} from "@azurbuilder/core";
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

  // 反向整合：專屬特殊兵裝、可打撈關卡、各槽位推薦裝備
  const maxVariant = ship.variants[ship.variants.length - 1];
  const uniqueEquipTypeKeys = Array.from(
    new Set(
      (maxVariant?.equipSlots ?? [])
        .filter((s) => s.equipTypes.length > 0)
        .map((s) => s.equipTypes.join(",")),
    ),
  );

  const [spweaponRes, dropChaptersRes, ...slotEquipResults] = await Promise.all([
    fetchSpweapons(new URLSearchParams({ shipGroupId: String(ship.groupId), pageSize: "5" })),
    fetchChapters(new URLSearchParams({ shipGroupId: String(ship.groupId), pageSize: "20" })),
    ...uniqueEquipTypeKeys.map((typesKey) =>
      fetchEquipments(
        new URLSearchParams({
          types: typesKey,
          hullType: String(ship.hullType),
          sort: "rarity",
          order: "desc",
          pageSize: "4",
        }),
      ).then((res) => [typesKey, res?.items ?? []] as const),
    ),
  ]);

  const equipByTypeKey = new Map<string, EquipmentListItem[]>(slotEquipResults);
  const recommendedBySlot: Record<number, EquipmentListItem[]> = {};
  for (const slot of maxVariant?.equipSlots ?? []) {
    const key = slot.equipTypes.join(",");
    recommendedBySlot[slot.slot] = equipByTypeKey.get(key) ?? [];
  }

  const uniqueSpweapon = spweaponRes?.items?.[0] ?? null;
  const dropChapters = dropChaptersRes?.items ?? [];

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
      <ShipDetailClient
        ship={ship}
        uniqueSpweapon={uniqueSpweapon}
        dropChapters={dropChapters}
        recommendedBySlot={recommendedBySlot}
      />
    </>
  );
}
