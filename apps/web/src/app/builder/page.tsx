import { FleetBuilderClient } from "@/components/fleet-builder-client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "艦隊配隊與連結分享器",
  description:
    "線上編排《碧藍航線》台服主力、先鋒與潛艇艦隊，自動過濾合法裝備槽與專屬兵裝，計算油耗、平均航速與總屬性，並一鍵產生永久短網址分享。",
  alternates: { canonical: "/builder" },
};

export default async function FleetBuilderPage(props: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await props.searchParams;
  const f = Array.isArray(sp.f) ? sp.f[0] : sp.f;

  return <FleetBuilderClient initialEncoded={f ?? null} />;
}
