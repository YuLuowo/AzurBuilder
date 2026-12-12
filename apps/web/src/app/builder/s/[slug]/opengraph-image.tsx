import { fetchFleetShare, fetchShipDetail, getAssetUrl } from "@/lib/api";
import { fetchImageAsPngDataUri, loadNotoSansTcSubset } from "@/lib/og-helpers";
import type { FleetSlotConfig, ShipDetailDto } from "@azurbuilder/core";
import { RARITY_MAP } from "@azurbuilder/core";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "AzurBuilder 艦隊配隊分享";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image(props: { params: Promise<{ slug: string }> }) {
  const { slug } = await props.params;
  const share = await fetchFleetShare(slug);

  if (!share) {
    return new ImageResponse(
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#09090b",
          color: "#fafafa",
          fontSize: 44,
        }}
      >
        AzurBuilder
      </div>,
      size,
    );
  }

  const allSlots = [...share.payload.main, ...share.payload.vanguard].filter(
    (s): s is FleetSlotConfig => s !== null,
  );
  const shipIds = Array.from(new Set(allSlots.map((s) => s.groupId)));
  const shipList = await Promise.all(shipIds.map((id) => fetchShipDetail(id)));

  const shipMap = new Map<number, ShipDetailDto>();
  for (const s of shipList) {
    if (s) shipMap.set(s.groupId, s);
  }

  const iconEntries = await Promise.all(
    shipIds.map(async (id) => {
      const s = shipMap.get(id);
      const png = await fetchImageAsPngDataUri(getAssetUrl(s?.iconPath), {
        width: 120,
        height: 120,
        fit: "cover",
      });
      return [id, png] as const;
    }),
  );
  const iconMap = new Map(iconEntries);

  const allText = [
    "AzurBuilder 艦隊配隊分享 主力艦隊 先鋒艦隊 空槽位 Lv. azurbuilder.com",
    share.title,
    share.description,
    ...shipList.map((s) => s?.name ?? ""),
  ].join("");

  const fontData = await loadNotoSansTcSubset(allText, 700);

  const renderRow = (label: string, slots: (FleetSlotConfig | null)[]) => (
    <div style={{ display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
      <div style={{ fontSize: 18, color: "#a1a1aa", fontWeight: 700 }}>{label}</div>
      <div style={{ display: "flex", gap: "14px" }}>
        {[0, 1, 2].map((idx) => {
          const slot = slots[idx] ?? null;
          const ship = slot ? shipMap.get(slot.groupId) : undefined;
          const png = slot ? iconMap.get(slot.groupId) : null;
          const rarityColor =
            ship?.rarity === 6 ? "#e879f9" : (RARITY_MAP[ship?.rarity ?? 2]?.color ?? "#3f3f46");

          return (
            <div
              key={`${label}-${idx}`}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: "162px",
                padding: "14px 10px",
                borderRadius: "12px",
                backgroundColor: "#111114",
                border: `1.5px solid ${slot ? rarityColor : "#27272a"}`,
                gap: "8px",
              }}
            >
              {png ? (
                <img
                  src={png}
                  width={108}
                  height={108}
                  alt={ship?.name ?? ""}
                  style={{ borderRadius: "10px", objectFit: "cover" }}
                />
              ) : (
                <div
                  style={{
                    width: "108px",
                    height: "108px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "10px",
                    backgroundColor: "#18181b",
                    color: "#52525b",
                    fontSize: 16,
                  }}
                >
                  空槽位
                </div>
              )}
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  fontSize: 18,
                  fontWeight: 700,
                  color: slot ? "#fafafa" : "#52525b",
                  textAlign: "center",
                  maxWidth: "144px",
                  overflow: "hidden",
                }}
              >
                {ship?.name ?? "—"}
              </div>
              {slot ? (
                <div style={{ display: "flex", fontSize: 14, color: "#a1a1aa" }}>
                  {`Lv.${slot.level}`}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#09090b",
        color: "#fafafa",
        padding: "42px 54px",
        fontFamily: fontData ? '"Noto Sans TC", sans-serif' : "sans-serif",
        position: "relative",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "6px",
          background: "linear-gradient(90deg, #67e8f9 0%, #c084fc 45%, #fde68a 100%)",
        }}
      />

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              fontSize: 18,
              color: "#a1a1aa",
            }}
          >
            <span style={{ color: "#fafafa", fontWeight: 700 }}>AzurBuilder</span>
            <span>· 艦隊配隊分享</span>
          </div>
          <div style={{ fontSize: 40, fontWeight: 700, color: "#fafafa" }}>{share.title}</div>
          {share.description ? (
            <div style={{ fontSize: 20, color: "#a1a1aa" }}>{share.description.slice(0, 60)}</div>
          ) : null}
        </div>
        <div style={{ fontSize: 18, color: "#71717a" }}>azurbuilder.com</div>
      </div>

      <div style={{ display: "flex", gap: "36px" }}>
        {renderRow("主力艦隊（後排）", share.payload.main)}
        {renderRow("先鋒艦隊（前排）", share.payload.vanguard)}
      </div>
    </div>,
    {
      ...size,
      fonts: fontData
        ? [{ name: "Noto Sans TC", data: fontData, style: "normal", weight: 700 }]
        : undefined,
    },
  );
}
