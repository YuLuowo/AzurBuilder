import { EquipmentDetailClient } from "@/components/equipment-detail-client";
import { fetchEquipmentDetail } from "@/lib/api";
import { EQUIP_TYPE_FALLBACK_MAP, RARITY_MAP } from "@azurbuilder/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export async function generateMetadata(props: {
  params: Promise<{ groupId: string }>;
}): Promise<Metadata> {
  const { groupId } = await props.params;
  const numericId = Number(groupId);
  if (!Number.isInteger(numericId) || numericId <= 0) return { title: "找不到裝備" };

  const eq = await fetchEquipmentDetail(numericId);
  if (!eq) return { title: "找不到裝備" };

  const typeName = EQUIP_TYPE_FALLBACK_MAP[eq.type]?.nameTw ?? "裝備";
  const rarityShort = RARITY_MAP[eq.rarity]?.shortCode ?? "";

  return {
    title: `${eq.name}（${typeName} · ${rarityShort}）`,
    description: `《碧藍航線》台服裝備 ${eq.name}（${typeName}）+0 至 ${eq.maxEnhanceLabel} 強化屬性、傷害、基準射速與技能效果。`,
    alternates: { canonical: `/equipments/${eq.groupId}` },
  };
}

export default async function EquipmentDetailPage(props: {
  params: Promise<{ groupId: string }>;
}) {
  const { groupId } = await props.params;
  const numericId = Number(groupId);
  if (!Number.isInteger(numericId) || numericId <= 0) notFound();

  const eq = await fetchEquipmentDetail(numericId);
  if (!eq) notFound();

  return <EquipmentDetailClient equipment={eq} />;
}
