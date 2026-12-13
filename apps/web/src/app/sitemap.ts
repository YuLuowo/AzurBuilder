import { SITE_URL, fetchEquipments, fetchShips } from "@/lib/api";
import type { MetadataRoute } from "next";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "weekly", priority: 1.0 },
    { url: `${SITE_URL}/ships`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/equipments`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/spweapons`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/skins`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    { url: `${SITE_URL}/live2d`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/chapters`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE_URL}/items`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE_URL}/builder`, lastModified: now, changeFrequency: "monthly", priority: 0.9 },
    { url: `${SITE_URL}/tools/cd`, lastModified: now, changeFrequency: "monthly", priority: 0.85 },
    {
      url: `${SITE_URL}/tools/compare`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.85,
    },
    { url: `${SITE_URL}/tools/tech`, lastModified: now, changeFrequency: "weekly", priority: 0.85 },
    {
      url: `${SITE_URL}/games/azurdle`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.8,
    },
  ];

  // 分頁抓取全部台服艦船
  let page = 1;
  while (page <= 15) {
    const res = await fetchShips(new URLSearchParams({ page: String(page), pageSize: "100" }));
    if (!res || res.items.length === 0) break;
    for (const ship of res.items) {
      entries.push({
        url: `${SITE_URL}/ships/${ship.groupId}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: ship.rarity >= 5 ? 0.8 : 0.7,
      });
    }
    if (page >= res.totalPages) break;
    page++;
  }

  // 分頁抓取全部台服裝備
  let eqPage = 1;
  while (eqPage <= 15) {
    const res = await fetchEquipments(
      new URLSearchParams({ page: String(eqPage), pageSize: "100" }),
    );
    if (!res || res.items.length === 0) break;
    for (const eq of res.items) {
      entries.push({
        url: `${SITE_URL}/equipments/${eq.groupId}`,
        lastModified: now,
        changeFrequency: "weekly",
        priority: eq.rarity >= 5 ? 0.75 : 0.6,
      });
    }
    if (eqPage >= res.totalPages) break;
    eqPage++;
  }

  return entries;
}
