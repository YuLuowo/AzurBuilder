import { fetchMetaStats } from "@/lib/api";
import { loadNotoSansTcSubset } from "@/lib/og-helpers";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "AzurBuilder — 碧藍航線台服資料庫與圖鑑工具";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const stats = await fetchMetaStats();
  const twVersion = stats?.twVersion ? `台服 TW v${stats.twVersion}` : "碧藍航線台服 TW";
  const shipsCount = stats?.counts.ships ?? 877;
  const equipsCount = stats?.counts.equipments ?? 877;
  const skinsCount = stats?.counts.skins ?? 2463;

  const titleText = "碧藍航線台服資料庫與圖鑑工具";
  const subtitleText =
    "收錄繁體中文艦船數值、裝備強化、特殊兵裝、艦隊配隊分享、CD 調速與艦隊科技查詢";
  const statsText = `${twVersion} 實裝艦船 ${shipsCount} 裝備 ${equipsCount} 換裝 ${skinsCount} AzurBuilder azurbuilder.com`;

  const fontData = await loadNotoSansTcSubset(`${titleText}${subtitleText}${statsText}`, 700);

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
        padding: "56px 68px",
        fontFamily: fontData ? '"Noto Sans TC", sans-serif' : "sans-serif",
        position: "relative",
      }}
    >
      {/* Top prismatic hairline */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "6px",
          background: "linear-gradient(90deg, #67e8f9 0%, #a5b4fc 30%, #f0abfc 60%, #fde68a 100%)",
        }}
      />

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ fontSize: 30, fontWeight: 700, letterSpacing: "-0.02em", color: "#fafafa" }}>
          AzurBuilder
        </div>
        <div
          style={{
            display: "flex",
            padding: "8px 18px",
            borderRadius: "8px",
            border: "1px solid rgba(245, 158, 11, 0.45)",
            backgroundColor: "rgba(245, 158, 11, 0.12)",
            color: "#fcd34d",
            fontSize: 20,
            fontWeight: 700,
          }}
        >
          {twVersion}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
        <div style={{ fontSize: 60, fontWeight: 700, lineHeight: 1.18, color: "#fafafa" }}>
          {titleText}
        </div>
        <div style={{ fontSize: 26, color: "#a1a1aa", lineHeight: 1.5 }}>{subtitleText}</div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "1px solid #27272a",
          paddingTop: "28px",
        }}
      >
        <div style={{ display: "flex", gap: "42px" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 18, color: "#71717a" }}>實裝艦船</span>
            <span style={{ fontSize: 36, fontWeight: 700, color: "#fafafa" }}>{shipsCount}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 18, color: "#71717a" }}>台服裝備</span>
            <span style={{ fontSize: 36, fontWeight: 700, color: "#fafafa" }}>{equipsCount}</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 18, color: "#71717a" }}>換裝立繪</span>
            <span style={{ fontSize: 36, fontWeight: 700, color: "#fafafa" }}>{skinsCount}</span>
          </div>
        </div>
        <div style={{ fontSize: 22, color: "#71717a" }}>azurbuilder.com</div>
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
