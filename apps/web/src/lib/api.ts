import {
  type ChapterDto,
  type CreateFleetShareInput,
  type EquipmentDetailDto,
  type EquipmentListItem,
  type FleetShareDto,
  type FleetTechInfo,
  type ItemDto,
  type PaginatedResponse,
  type ShipDetailDto,
  type ShipListItem,
  type ShipRankingItem,
  type SkinGalleryItem,
  type SpweaponDto,
  type VoiceSearchHit,
  buildCdnUrl,
} from "@azurbuilder/core";

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://azurbuilder.com").replace(
  /\/+$/,
  "",
);

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001").replace(
  /\/+$/,
  "",
);

export const CDN_BASE_URL = (
  process.env.NEXT_PUBLIC_CDN_URL ?? "https://cdn.azurbuilder.com"
).replace(/\/+$/, "");

export function getAssetUrl(path: string | null | undefined): string | null {
  return buildCdnUrl(CDN_BASE_URL, path);
}

export interface EnumItem {
  code: number;
  nameTw: string;
  shortCode: string | null;
  meta?: Record<string, unknown>;
}

export interface MetaEnumsResponse {
  twVersion: string | null;
  enums: {
    nationality: EnumItem[];
    hull_type: EnumItem[];
    rarity: EnumItem[];
    armor_type: EnumItem[];
    handbook_type: EnumItem[];
    equip_type?: EnumItem[];
  };
}

export interface MetaStatsResponse {
  twVersion: string | null;
  lastSyncedAt: string | null;
  counts: {
    ships: number;
    skins: number;
    skills: number;
    retrofits: number;
    equipments: number;
    spweapons: number;
    chapters?: number;
    items?: number;
  };
  featuredShips: ShipListItem[];
}

export interface FleetTechShipRow {
  groupId: number;
  indexId: number;
  name: string;
  nationality: number;
  hullType: number;
  rarity: number;
  iconPath: string | null;
  fleetTech: FleetTechInfo;
}

const isDev = process.env.NODE_ENV === "development";

function fetchOpts(revalidateSeconds: number): RequestInit & { next?: { revalidate: number } } {
  return isDev ? { cache: "no-store" } : { next: { revalidate: revalidateSeconds } };
}

export async function fetchMetaEnums(): Promise<MetaEnumsResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/meta/enums`, fetchOpts(3600));
    if (!res.ok) return null;
    return (await res.json()) as MetaEnumsResponse;
  } catch {
    return null;
  }
}

export async function fetchMetaStats(): Promise<MetaStatsResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/meta/stats`, fetchOpts(3600));
    if (!res.ok) return null;
    return (await res.json()) as MetaStatsResponse;
  } catch {
    return null;
  }
}

export async function fetchShips(
  params: URLSearchParams,
): Promise<PaginatedResponse<ShipListItem> | null> {
  try {
    const qs = params.toString();
    const res = await fetch(`${API_BASE_URL}/api/v1/ships${qs ? `?${qs}` : ""}`, fetchOpts(300));
    if (!res.ok) return null;
    return (await res.json()) as PaginatedResponse<ShipListItem>;
  } catch {
    return null;
  }
}

export async function fetchShipDetail(groupId: number): Promise<ShipDetailDto | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/ships/${groupId}`, fetchOpts(300));
    if (!res.ok) return null;
    return (await res.json()) as ShipDetailDto;
  } catch {
    return null;
  }
}

export async function fetchFleetTechShips(): Promise<FleetTechShipRow[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/ships/tech`, fetchOpts(3600));
    if (!res.ok) return [];
    return (await res.json()) as FleetTechShipRow[];
  } catch {
    return [];
  }
}

export async function fetchSkinVoices(skinId: number): Promise<{
  skinId: number;
  lines: Record<string, unknown>;
  extraLines: Record<string, unknown>;
} | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/skins/${skinId}/voices`);
    if (!res.ok) return null;
    return (await res.json()) as {
      skinId: number;
      lines: Record<string, unknown>;
      extraLines: Record<string, unknown>;
    };
  } catch {
    return null;
  }
}

export async function fetchEquipments(
  params: URLSearchParams,
): Promise<PaginatedResponse<EquipmentListItem> | null> {
  try {
    const qs = params.toString();
    const res = await fetch(
      `${API_BASE_URL}/api/v1/equipments${qs ? `?${qs}` : ""}`,
      fetchOpts(300),
    );
    if (!res.ok) return null;
    return (await res.json()) as PaginatedResponse<EquipmentListItem>;
  } catch {
    return null;
  }
}

export async function fetchEquipmentDetail(groupId: number): Promise<EquipmentDetailDto | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/equipments/${groupId}`, fetchOpts(300));
    if (!res.ok) return null;
    return (await res.json()) as EquipmentDetailDto;
  } catch {
    return null;
  }
}

export async function fetchSpweapons(
  params: URLSearchParams,
): Promise<PaginatedResponse<SpweaponDto> | null> {
  try {
    const qs = params.toString();
    const res = await fetch(
      `${API_BASE_URL}/api/v1/spweapons${qs ? `?${qs}` : ""}`,
      fetchOpts(300),
    );
    if (!res.ok) return null;
    return (await res.json()) as PaginatedResponse<SpweaponDto>;
  } catch {
    return null;
  }
}

export async function createFleetShare(
  input: CreateFleetShareInput,
): Promise<FleetShareDto | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/fleets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) return null;
    return (await res.json()) as FleetShareDto;
  } catch {
    return null;
  }
}

export async function fetchFleetShare(slug: string): Promise<FleetShareDto | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/fleets/${encodeURIComponent(slug)}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as FleetShareDto;
  } catch {
    return null;
  }
}

export async function fetchChapters(
  params: URLSearchParams,
): Promise<PaginatedResponse<ChapterDto> | null> {
  try {
    const qs = params.toString();
    const res = await fetch(`${API_BASE_URL}/api/v1/chapters${qs ? `?${qs}` : ""}`, fetchOpts(300));
    if (!res.ok) return null;
    return (await res.json()) as PaginatedResponse<ChapterDto>;
  } catch {
    return null;
  }
}

export async function fetchItems(
  params: URLSearchParams,
): Promise<PaginatedResponse<ItemDto> | null> {
  try {
    const qs = params.toString();
    const res = await fetch(`${API_BASE_URL}/api/v1/items${qs ? `?${qs}` : ""}`, fetchOpts(300));
    if (!res.ok) return null;
    return (await res.json()) as PaginatedResponse<ItemDto>;
  } catch {
    return null;
  }
}

export async function fetchAllShipsCompact(): Promise<ShipListItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/v1/ships/index`, fetchOpts(3600));
    if (!res.ok) return [];
    return (await res.json()) as ShipListItem[];
  } catch {
    return [];
  }
}

export async function fetchShipRankings(params: URLSearchParams): Promise<ShipRankingItem[]> {
  try {
    const qs = params.toString();
    const res = await fetch(
      `${API_BASE_URL}/api/v1/ships/rankings${qs ? `?${qs}` : ""}`,
      fetchOpts(300),
    );
    if (!res.ok) return [];
    return (await res.json()) as ShipRankingItem[];
  } catch {
    return [];
  }
}

export async function fetchSkinsGallery(
  params: URLSearchParams,
): Promise<PaginatedResponse<SkinGalleryItem> | null> {
  try {
    const qs = params.toString();
    const res = await fetch(`${API_BASE_URL}/api/v1/skins${qs ? `?${qs}` : ""}`, fetchOpts(300));
    if (!res.ok) return null;
    return (await res.json()) as PaginatedResponse<SkinGalleryItem>;
  } catch {
    return null;
  }
}

export async function searchSkinVoices(
  params: URLSearchParams,
): Promise<PaginatedResponse<VoiceSearchHit> | null> {
  try {
    const qs = params.toString();
    const res = await fetch(
      `${API_BASE_URL}/api/v1/skins/voices/search${qs ? `?${qs}` : ""}`,
      fetchOpts(300),
    );
    if (!res.ok) return null;
    return (await res.json()) as PaginatedResponse<VoiceSearchHit>;
  } catch {
    return null;
  }
}
