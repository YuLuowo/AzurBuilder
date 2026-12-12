import { FleetBuilderClient } from "@/components/fleet-builder-client";
import { SITE_URL, fetchEquipmentDetail, fetchFleetShare, fetchShipDetail } from "@/lib/api";
import type { EquipmentListItem, FleetSlotConfig, ShipDetailDto } from "@azurbuilder/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export async function generateMetadata(props: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await props.params;
  const share = await fetchFleetShare(slug);
  if (!share) return { title: "找不到配隊分享" };

  return {
    title: `${share.title} — 艦隊配隊分享`,
    description:
      share.description ||
      `查看玩家分享的《碧藍航線》台服艦隊配置「${share.title}」，並可一鍵複製至配隊器編輯。`,
    openGraph: {
      title: `${share.title} | AzurBuilder 艦隊分享`,
      description: share.description || "點擊檢視完整主力、先鋒編組與裝備搭配。",
      url: `${SITE_URL}/builder/s/${share.slug}`,
    },
    twitter: {
      card: "summary_large_image",
      title: `${share.title} | AzurBuilder 艦隊分享`,
      description: share.description || "點擊檢視完整主力、先鋒編組與裝備搭配。",
    },
  };
}

export default async function SharedFleetPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const share = await fetchFleetShare(slug);
  if (!share) notFound();

  const allSlots = [
    ...share.payload.main,
    ...share.payload.vanguard,
    ...(share.payload.submarine ?? []),
  ].filter((s): s is FleetSlotConfig => s !== null);

  const shipIds = Array.from(new Set(allSlots.map((s) => s.groupId)));
  const equipIds = Array.from(
    new Set(allSlots.flatMap((s) => s.equips).filter((id): id is number => id !== null)),
  );

  const [shipResults, equipResults] = await Promise.all([
    Promise.all(shipIds.map((id) => fetchShipDetail(id))),
    Promise.all(equipIds.map((id) => fetchEquipmentDetail(id))),
  ]);

  const initialShipDetails: Record<number, ShipDetailDto> = {};
  for (const s of shipResults) {
    if (s) initialShipDetails[s.groupId] = s;
  }

  const initialEquipCache: Record<number, EquipmentListItem> = {};
  for (const eq of equipResults) {
    if (eq) initialEquipCache[eq.groupId] = eq;
  }

  return (
    <FleetBuilderClient
      initialShare={share}
      initialShipDetails={initialShipDetails}
      initialEquipCache={initialEquipCache}
      readOnly
    />
  );
}
