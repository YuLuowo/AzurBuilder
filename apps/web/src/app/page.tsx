import { HomeSearchBar } from "@/components/home-search-bar";
import { DotPattern } from "@/components/magic/dot-pattern";
import { NumberTicker } from "@/components/magic/number-ticker";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { API_BASE_URL, SITE_URL, fetchMetaStats, getAssetUrl } from "@/lib/api";
import { getRarityFrameClass, getRarityTextClass } from "@/lib/rarity";
import { HULL_TYPE_FALLBACK_MAP, RARITY_MAP, getNationalityName } from "@azurbuilder/core";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

const QUICK_FACTIONS = [
  { code: 1, name: "白鷹" },
  { code: 2, name: "皇家" },
  { code: 3, name: "重櫻" },
  { code: 4, name: "鐵血" },
  { code: 5, name: "東煌" },
  { code: 6, name: "薩丁帝國" },
  { code: 7, name: "北方聯合" },
  { code: 8, name: "自由鳶尾" },
  { code: 9, name: "維希教廷" },
  { code: 11, name: "鬱金王國" },
  { code: 12, name: "晶環聯盟" },
  { code: 97, name: "META" },
];

const QUICK_HULLS = [
  { code: 1, name: "驅逐 DD" },
  { code: 2, name: "輕巡 CL" },
  { code: 3, name: "重巡 CA" },
  { code: 18, name: "超巡 CB" },
  { code: 5, name: "戰列 BB" },
  { code: 4, name: "戰巡 BC" },
  { code: 7, name: "航母 CV" },
  { code: 6, name: "輕航 CVL" },
  { code: 8, name: "潛艇 SS" },
];

const GEO_FAQS = [
  {
    q: "AzurBuilder 的資料是哪一個伺服器的？多久更新一次？",
    a: "本站所有艦船名稱、數值成長、技能描述與語音台詞均直接解析自《碧藍航線》台服（TW）客戶端資料，並透過自動化排程於每週五（台服週四例行維護後）同步更新至最新實裝版本。",
  },
  {
    q: "艦船詳情頁的 Lv.1–125 面板數值是如何計算的？",
    a: "本站採用與台服遊戲客戶端一致的公式：將基礎值加上 1–100 級線性成長、100–125 級額外成長與滿強化值後，再乘上好感度倍率（陌生 1.00 至誓約 200 的 1.12，航速與幸運不受好感度影響）並向下取整。",
  },
  {
    q: "開發者或 Discord Bot 可以直接串接 AzurBuilder 的資料嗎？",
    a: "可以。本站提供公開的 REST API 與完整的 OpenAPI / Swagger 互動文件（api.azurbuilder.com/docs），涵蓋艦船篩選查詢、詳情數值、技能、語音與常數對照表。",
  },
];

export default async function HomePage() {
  const stats = await fetchMetaStats();
  const counts = stats?.counts ?? {
    ships: 0,
    skins: 0,
    skills: 0,
    retrofits: 0,
    equipments: 0,
    spweapons: 0,
  };
  const featured = stats?.featuredShips ?? [];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: "AzurBuilder",
        alternateName: "碧藍航線台服資料庫",
        url: SITE_URL,
        inLanguage: "zh-TW",
        potentialAction: {
          "@type": "SearchAction",
          target: `${SITE_URL}/ships?q={search_term_string}`,
          "query-input": "required name=search_term_string",
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: GEO_FAQS.map((item) => ({
          "@type": "Question",
          name: item.q,
          acceptedAnswer: {
            "@type": "Answer",
            text: item.a,
          },
        })),
      },
    ],
  };

  return (
    <div className="space-y-14">
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: Structured JSON-LD for SEO/GEO
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Editorial Hero */}
      <section className="relative overflow-hidden rounded-xl border border-zinc-800/90 bg-zinc-950 px-6 py-12 sm:px-10 sm:py-16">
        <DotPattern
          width={22}
          height={22}
          cr={1}
          className="[mask-image:radial-gradient(560px_circle_at_75%_25%,white,transparent)]"
        />

        <div className="relative z-10 max-w-3xl space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
            <Badge variant="gold">
              {stats?.twVersion ? `台服 TW v${stats.twVersion}` : "碧藍航線台服 TW"}
            </Badge>
            <span>每週維護後自動同步</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl">
              碧藍航線台服資料庫與圖鑑工具
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              以台服繁體中文實裝資料為準，整合艦船數值成長、Lv.1–125
              好感度互動試算、突破武器效率、Lv.1–10 技能參數、換裝立繪與艦隊科技查詢。
            </p>
          </div>

          <HomeSearchBar />

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <Button asChild variant="outline" size="sm">
              <Link href="/ships">艦船圖鑑</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/builder">艦隊配隊分享</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/equipments">裝備圖鑑</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/chapters">關卡掉落表</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/skins">換裝與台詞搜尋</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/tools/compare">艦船比較 / eHP</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/games/azurdle">每日猜艦娘</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <a href={`${API_BASE_URL}/docs`} target="_blank" rel="noreferrer">
                OpenAPI 文件
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </Button>
          </div>
        </div>
      </section>

      {/* Live Database Metrics */}
      <section aria-label="資料庫收錄統計" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "台服實裝艦船", value: counts.ships, unit: "艘" },
          { label: "台服裝備圖鑑", value: counts.equipments, unit: "件" },
          { label: "收錄換裝立繪", value: counts.skins, unit: "套" },
          { label: "特殊兵裝（專武）", value: counts.spweapons, unit: "件" },
        ].map((metric) => (
          <div
            key={metric.label}
            className="rounded-lg border border-zinc-800/80 bg-zinc-950/60 px-4 py-4"
          >
            <div className="text-xs text-zinc-500">{metric.label}</div>
            <div className="mt-1.5 flex items-baseline gap-1">
              <NumberTicker
                value={metric.value}
                className="font-mono text-2xl font-semibold tracking-tight text-zinc-100"
              />
              <span className="text-xs text-zinc-500">{metric.unit}</span>
            </div>
          </div>
        ))}
      </section>

      {/* Quick Filter Directory (SEO internal links + fast user nav) */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">依陣營快速查詢</h2>
            <Link href="/ships" className="text-xs text-zinc-400 hover:text-zinc-200">
              全部陣營 →
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_FACTIONS.map((faction) => (
              <Link
                key={faction.code}
                href={`/ships?nationality=${faction.code}`}
                className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-zinc-600 hover:bg-zinc-900 hover:text-zinc-100"
              >
                {faction.name}
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-zinc-800/80 bg-zinc-950/50 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-100">依艦種快速查詢</h2>
            <Link href="/ships" className="text-xs text-zinc-400 hover:text-zinc-200">
              全部艦種 →
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_HULLS.map((hull) => (
              <Link
                key={hull.code}
                href={`/ships?hullType=${hull.code}`}
                className="rounded-md border border-zinc-800 bg-zinc-900/60 px-3 py-1.5 text-xs text-zinc-300 transition-colors hover:border-zinc-600 hover:bg-zinc-900 hover:text-zinc-100"
              >
                {hull.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Featured UR Ships (Crisp 64x64 compact cards) */}
      {featured.length > 0 ? (
        <section className="space-y-4">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-zinc-100">
                海上傳奇（UR）精選
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                點擊任一艦船檢視 Lv.1–125 面板數值、突破裝備槽效率與技能試算
              </p>
            </div>
            <Link href="/ships?rarity=6" className="text-xs text-zinc-400 hover:text-zinc-100">
              查看全部 UR →
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {featured.map((ship) => {
              const iconUrl = getAssetUrl(ship.iconPath);
              const hullInfo = HULL_TYPE_FALLBACK_MAP[ship.hullType];
              const rarityInfo = RARITY_MAP[ship.rarity];
              return (
                <Link
                  key={ship.groupId}
                  href={`/ships/${ship.groupId}`}
                  className="group flex items-center gap-3 rounded-lg border border-zinc-800/90 bg-zinc-950/70 p-2.5 transition-colors hover:border-zinc-600 hover:bg-zinc-900/70"
                >
                  <div
                    className={`h-16 w-16 shrink-0 overflow-hidden rounded-md bg-zinc-900 ${getRarityFrameClass(ship.rarity)}`}
                  >
                    {iconUrl ? (
                      <img
                        src={iconUrl}
                        alt={ship.name}
                        width={64}
                        height={64}
                        loading="lazy"
                        className="h-16 w-16 object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[10px] text-zinc-600">
                        #{ship.indexId}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-zinc-100 group-hover:text-white">
                        {ship.name}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <span>{getNationalityName(ship.nationality)}</span>
                      <span className="text-zinc-700">·</span>
                      <span>{hullInfo?.nameTw ?? ship.hullType}</span>
                      <span className="text-zinc-700">·</span>
                      <span
                        className={`font-mono font-semibold ${getRarityTextClass(ship.rarity)}`}
                      >
                        {rarityInfo?.shortCode}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-zinc-600">
                      No.{ship.indexId}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      <Separator />

      {/* Announcements & GEO FAQ */}
      <section className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <h2 className="text-base font-semibold text-zinc-100">台服更新與站務公告</h2>
          <div className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800/80 bg-zinc-950/60">
            {[
              {
                date: stats?.lastSyncedAt
                  ? new Date(stats.lastSyncedAt).toISOString().slice(0, 10)
                  : "每週五更新",
                tag: "資料同步",
                title: `台服資料已同步至 TW v${stats?.twVersion ?? "最新"}`,
                body: `目前已收錄 ${counts.ships} 艘艦船、${counts.equipments} 件裝備、${counts.skins} 套換裝與 ${counts.spweapons} 件特殊兵裝。`,
              },
              {
                date: "新功能上線",
                tag: "新功能",
                title: "主線／活動關卡掉落表、道具圖鑑與換裝畫廊全面上線",
                body: `完整串接 ${counts.chapters ?? 1164} 個關卡（含鎖油與制空）與 ${counts.items ?? 3838} 項道具設計圖，並新增 Live2D 畫廊與「聽台詞找老婆」台詞全文搜尋。`,
              },
              {
                date: "工具擴充",
                tag: "新功能",
                title: "艦船並排比較器、eHP 排行、配隊一鍵調速與 Azurdle 猜艦娘",
                body: "艦船詳情頁已整合專屬兵裝、推薦裝備與打撈關卡；配隊器支援一鍵帶入 CD 調速時間軸，每日猜艦娘同步開放挑戰。",
              },
            ].map((notice) => (
              <div key={notice.title} className="p-4">
                <div className="flex items-center gap-2 text-[11px] text-zinc-500">
                  <Badge variant={notice.tag === "資料同步" ? "gold" : "secondary"}>
                    {notice.tag}
                  </Badge>
                  <span className="font-mono">{notice.date}</span>
                </div>
                <div className="mt-1.5 text-xs font-semibold text-zinc-200">{notice.title}</div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-400">{notice.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <h2 className="text-base font-semibold text-zinc-100">關於台服資料與計算說明</h2>
          <dl className="divide-y divide-zinc-800/80 rounded-lg border border-zinc-800/80 bg-zinc-950/50">
            {GEO_FAQS.map((faq) => (
              <div key={faq.q} className="p-4">
                <dt className="text-xs font-semibold text-zinc-200">{faq.q}</dt>
                <dd className="mt-1.5 text-xs leading-relaxed text-zinc-400">{faq.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}
