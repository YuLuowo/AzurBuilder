import { fetchShipDetail, getAssetUrl } from "@/lib/api";
import { fetchImageAsPngDataUri, loadNotoSansTcSubset } from "@/lib/og-helpers";
import {
  ARMOR_TYPE_MAP,
  HULL_TYPE_FALLBACK_MAP,
  RARITY_MAP,
  calculateShipStats,
  getNationalityName,
} from "@azurbuilder/core";
import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "AzurBuilder 艦船圖鑑預覽";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

function getAccentBar(rarity: number): string {
  switch (rarity) {
    case 6:
      return "linear-gradient(90deg, #67e8f9 0%, #a5b4fc 30%, #f0abfc 58%, #fda4af 80%, #fde68a 100%)";
    case 5:
      return "#facc15";
    case 4:
      return "#c084fc";
    case 3:
      return "#38bdf8";
    default:
      return "#71717a";
  }
}

export default async function Image(props: { params: Promise<{ groupId: string }> }) {
  const { groupId } = await props.params;
  const ship = await fetchShipDetail(Number(groupId));

  if (!ship) {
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

  const rarityInfo = RARITY_MAP[ship.rarity];
  const hullInfo = HULL_TYPE_FALLBACK_MAP[ship.hullType];
  const armorInfo = ARMOR_TYPE_MAP[ship.armorType];
  const nationName = getNationalityName(ship.nationality);

  const maxVariant = ship.variants[ship.variants.length - 1];
  const lv125 = maxVariant
    ? calculateShipStats({
        level: 125,
        intimacyMultiplier: 1.06,
        baseAttrs: maxVariant.baseAttrs,
        growthAttrs: maxVariant.growthAttrs,
        growthExtraAttrs: maxVariant.growthExtraAttrs,
        strengthenAttrs: maxVariant.strengthenAttrs,
      })
    : null;

  const primaryOffense =
    lv125 && lv125.air > lv125.cannon && lv125.air > lv125.torpedo
      ? { label: "航空", value: lv125.air }
      : lv125 && lv125.torpedo > lv125.cannon
        ? { label: "雷擊", value: lv125.torpedo }
        : { label: "炮擊", value: lv125?.cannon ?? 0 };

  const statCards = [
    { label: "耐久", value: lv125?.durability ?? 0 },
    primaryOffense,
    { label: "防空", value: lv125?.antiaircraft ?? 0 },
    { label: "裝填", value: lv125?.reload ?? 0 },
  ];

  const defaultSkin = ship.skins.find((s) => s.skinId === ship.defaultSkinId) ?? ship.skins[0];
  const paintingUrl = getAssetUrl(defaultSkin?.assets.painting);
  const iconUrl = getAssetUrl(ship.iconPath);

  const allText = [
    "AzurBuilder 碧藍航線台服圖鑑 支援改造 滿級愛數值 Lv.125 azurbuilder.com No.",
    ship.name,
    ship.englishName ?? "",
    rarityInfo?.nameTw ?? "",
    rarityInfo?.shortCode ?? "",
    hullInfo?.nameTw ?? "",
    armorInfo?.nameTw ?? "",
    nationName,
    ...statCards.map((c) => `${c.label}${c.value}`),
  ].join("");

  const [fontData, paintingPng, iconPng] = await Promise.all([
    loadNotoSansTcSubset(allText, 700),
    fetchImageAsPngDataUri(paintingUrl, { width: 520, height: 600, fit: "contain" }),
    fetchImageAsPngDataUri(iconUrl, { width: 96, height: 96, fit: "cover" }),
  ]);

  const accent = getAccentBar(ship.rarity);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        backgroundColor: "#09090b",
        color: "#fafafa",
        fontFamily: fontData ? '"Noto Sans TC", sans-serif' : "sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Top rarity accent bar */}
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "6px",
          background: accent,
        }}
      />

      {/* Left Column: Info & Lv.125 Stats */}
      <div
        style={{
          width: "670px",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "46px 36px 42px 54px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <span style={{ fontSize: 22, fontWeight: 700, color: "#e4e4e7" }}>AzurBuilder</span>
            <span style={{ fontSize: 18, color: "#71717a" }}>· 碧藍航線台服圖鑑</span>
          </div>
          <span style={{ fontSize: 18, color: "#71717a" }}>No.{ship.indexId}</span>
        </div>

        {/* Ship Identity */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            {iconPng ? (
              <img
                src={iconPng}
                width={88}
                height={88}
                alt={ship.name}
                style={{
                  borderRadius: "12px",
                  border: `2px solid ${ship.rarity === 6 ? "#e879f9" : (rarityInfo?.color ?? "#52525b")}`,
                }}
              />
            ) : null}
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              <div style={{ fontSize: 54, fontWeight: 700, lineHeight: 1.1, color: "#fafafa" }}>
                {ship.name}
              </div>
              {ship.englishName ? (
                <div style={{ fontSize: 21, color: "#a1a1aa" }}>{ship.englishName}</div>
              ) : null}
            </div>
          </div>

          {/* Badges */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
            <div
              style={{
                display: "flex",
                padding: "6px 14px",
                borderRadius: "8px",
                border: `1.5px solid ${ship.rarity === 6 ? "#c084fc" : (rarityInfo?.color ?? "#52525b")}`,
                backgroundColor: "#141418",
                color: ship.rarity === 6 ? "#f0abfc" : (rarityInfo?.color ?? "#e4e4e7"),
                fontSize: 20,
                fontWeight: 700,
              }}
            >
              {rarityInfo?.shortCode} · {rarityInfo?.nameTw}
            </div>
            <div
              style={{
                display: "flex",
                padding: "6px 14px",
                borderRadius: "8px",
                backgroundColor: "#18181b",
                border: "1px solid #27272a",
                color: "#d4d4d8",
                fontSize: 20,
              }}
            >
              {nationName}
            </div>
            <div
              style={{
                display: "flex",
                padding: "6px 14px",
                borderRadius: "8px",
                backgroundColor: "#18181b",
                border: "1px solid #27272a",
                color: "#d4d4d8",
                fontSize: 20,
              }}
            >
              {hullInfo?.nameTw ?? ship.hullType}
            </div>
            <div
              style={{
                display: "flex",
                padding: "6px 14px",
                borderRadius: "8px",
                backgroundColor: "#18181b",
                border: "1px solid #27272a",
                color: "#a1a1aa",
                fontSize: 20,
              }}
            >
              {armorInfo?.nameTw ?? "輕型裝甲"}
            </div>
            {ship.hasRetrofit ? (
              <div
                style={{
                  display: "flex",
                  padding: "6px 14px",
                  borderRadius: "8px",
                  backgroundColor: "rgba(245, 158, 11, 0.15)",
                  border: "1px solid rgba(245, 158, 11, 0.45)",
                  color: "#fcd34d",
                  fontSize: 20,
                }}
              >
                支援改造
              </div>
            ) : null}
          </div>
        </div>

        {/* Lv.125 Stat Strip */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div style={{ fontSize: 16, color: "#71717a" }}>Lv.125 愛 面板參考</div>
          <div style={{ display: "flex", gap: "12px" }}>
            {statCards.map((st) => (
              <div
                key={st.label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                  padding: "12px 16px",
                  borderRadius: "10px",
                  backgroundColor: "#111114",
                  border: "1px solid #27272a",
                }}
              >
                <span style={{ fontSize: 16, color: "#a1a1aa" }}>{st.label}</span>
                <span style={{ fontSize: 30, fontWeight: 700, color: "#fafafa", marginTop: "2px" }}>
                  {st.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right Column: Character Painting */}
      <div
        style={{
          width: "530px",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "radial-gradient(circle at 55% 50%, #181820 0%, #09090b 75%)",
          borderLeft: "1px solid #1f1f24",
          padding: "16px",
        }}
      >
        {paintingPng ? (
          <img
            src={paintingPng}
            width={490}
            height={580}
            alt={ship.name}
            style={{ objectFit: "contain" }}
          />
        ) : iconPng ? (
          <img
            src={iconPng}
            width={240}
            height={240}
            alt={ship.name}
            style={{ borderRadius: "16px", objectFit: "cover" }}
          />
        ) : null}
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
