import { CdCalculatorClient } from "@/components/cd-calculator-client";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "主炮 / 空襲 CD 調速時間軸計算機",
  description:
    "精準試算《碧藍航線》台服航母空襲與戰列主炮冷卻時間，支援同時比對 3 艘後排主力並對照海倫娜 20s / 16s 雷達掃描增傷軸。",
  alternates: { canonical: "/tools/cd" },
};

export default async function CdCalculatorPage(props: {
  searchParams: Promise<{ preset?: string }>;
}) {
  const sp = await props.searchParams;
  return <CdCalculatorClient initialPreset={sp.preset ?? null} />;
}
