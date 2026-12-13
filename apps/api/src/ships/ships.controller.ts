import { shipQuerySchema } from "@azurbuilder/core";
import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseIntPipe,
  Query,
} from "@nestjs/common";
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from "@nestjs/swagger";
import { ShipsService } from "./ships.service";

@ApiTags("Ships (艦船圖鑑)")
@Controller("ships")
export class ShipsController {
  constructor(@Inject(ShipsService) private readonly shipsService: ShipsService) {}

  @Get()
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "查詢台服艦船圖鑑列表（支援多條件篩選與分頁）" })
  @ApiQuery({ name: "q", required: false, description: "關鍵字（繁中船名、英文代號、編號）" })
  @ApiQuery({
    name: "nationality",
    required: false,
    type: Number,
    description: "陣營代碼（如 1=白鷹, 2=皇家, 3=重櫻）",
  })
  @ApiQuery({
    name: "hullType",
    required: false,
    type: Number,
    description: "艦種代碼（如 1=驅逐, 2=輕巡, 5=戰列, 7=航母）",
  })
  @ApiQuery({
    name: "rarity",
    required: false,
    type: Number,
    description: "稀有度（2=N, 3=R, 4=SR, 5=SSR, 6=UR）",
  })
  @ApiQuery({
    name: "handbookType",
    required: false,
    type: Number,
    description: "圖鑑分類（0=一般, 1=聯動, 2=科研, 3=META）",
  })
  @ApiQuery({
    name: "hasRetrofit",
    required: false,
    type: Boolean,
    description: "僅篩選可改造艦船",
  })
  @ApiQuery({
    name: "sort",
    required: false,
    enum: ["index", "rarity", "name", "groupId"],
    description: "排序欄位",
  })
  @ApiQuery({ name: "order", required: false, enum: ["asc", "desc"], description: "排序方向" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "頁碼（預設 1）" })
  @ApiQuery({
    name: "pageSize",
    required: false,
    type: Number,
    description: "每頁筆數（1~100，預設 48）",
  })
  @ApiOkResponse({ description: "分頁艦船列表" })
  async list(@Query() rawQuery: Record<string, unknown>) {
    const parsed = shipQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: "查詢參數格式錯誤",
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    return this.shipsService.listShips(parsed.data);
  }

  @Get("tech")
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "取得全部具艦隊科技加成之艦船總表（供科技點追蹤器使用）" })
  @ApiOkResponse({ description: "艦隊科技艦船陣列" })
  async listFleetTech() {
    return this.shipsService.listFleetTechShips();
  }

  @Get("index")
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "取得全部台服艦船輕量索引（供比較器、配隊與猜艦娘使用）" })
  @ApiOkResponse({ description: "全部艦船輕量陣列" })
  async listCompactIndex() {
    return this.shipsService.listAllShipsCompact();
  }

  @Get("rankings")
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "依艦種與屬性計算實戰面板與有效耐久（eHP）排行榜" })
  @ApiQuery({ name: "hullType", required: false, type: Number, description: "艦種代碼" })
  @ApiQuery({ name: "nationality", required: false, type: Number, description: "陣營代碼" })
  @ApiQuery({ name: "rarity", required: false, type: Number, description: "稀有度（2~6）" })
  @ApiQuery({
    name: "sort",
    required: false,
    enum: [
      "ehp",
      "durability",
      "cannon",
      "torpedo",
      "air",
      "antiaircraft",
      "reload",
      "dodge",
      "hit",
      "antisub",
    ],
    description: "排行指標（預設 ehp）",
  })
  @ApiQuery({
    name: "level",
    required: false,
    type: Number,
    description: "艦船等級（1~125，預設 125）",
  })
  @ApiQuery({
    name: "intimacy",
    required: false,
    description: "好感度（stranger/friendly/crush/love/oath/oath200，預設 love）",
  })
  @ApiQuery({
    name: "enemyHit",
    required: false,
    type: Number,
    description: "敵方命中基準值（預設 75）",
  })
  @ApiQuery({
    name: "limit",
    required: false,
    type: Number,
    description: "回傳前幾名（預設 50，上限 100）",
  })
  @ApiOkResponse({ description: "排序後之艦船數值與 eHP 排行" })
  async listRankings(@Query() rawQuery: Record<string, unknown>) {
    const num = (v: unknown) => {
      if (v === undefined || v === "") return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };
    return this.shipsService.listShipRankings({
      hullType: num(rawQuery.hullType),
      nationality: num(rawQuery.nationality),
      rarity: num(rawQuery.rarity),
      sort: typeof rawQuery.sort === "string" ? rawQuery.sort : "ehp",
      level: num(rawQuery.level),
      intimacy: typeof rawQuery.intimacy === "string" ? rawQuery.intimacy : "love",
      enemyHit: num(rawQuery.enemyHit),
      limit: num(rawQuery.limit),
    });
  }

  @Get(":groupId")
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({
    summary: "取得單一艦船完整詳情（突破階段、數值參數、裝備槽、技能、換裝、改造與艦隊科技）",
  })
  @ApiParam({ name: "groupId", type: Number, description: "艦船 group_id（例如企業 10706）" })
  @ApiOkResponse({ description: "艦船完整資料" })
  @ApiNotFoundResponse({ description: "找不到對應艦船" })
  async getDetail(@Param("groupId", ParseIntPipe) groupId: number) {
    return this.shipsService.getShipDetail(groupId);
  }
}

@ApiTags("Skins & Voices (換裝語音)")
@Controller("skins")
export class SkinsController {
  constructor(@Inject(ShipsService) private readonly shipsService: ShipsService) {}

  @Get()
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({
    summary: "瀏覽台服全艦船換裝立繪畫廊（支援 Live2D / 動態 / 誓約 / 畫師 / 聲優篩選）",
  })
  @ApiQuery({ name: "q", required: false, description: "關鍵字（船名、換裝名或描述）" })
  @ApiQuery({
    name: "tag",
    required: false,
    type: Number,
    description: "換裝標籤（1=Live2D, 4=動態立繪, 7=誓約, 9=L2D+）",
  })
  @ApiQuery({ name: "illustratorId", required: false, type: Number, description: "畫師 ID" })
  @ApiQuery({ name: "voiceActorId", required: false, type: Number, description: "聲優 ID" })
  @ApiQuery({
    name: "nonDefaultOnly",
    required: false,
    type: Boolean,
    description: "僅顯示非預設換裝（預設 true）",
  })
  @ApiQuery({
    name: "hasLive2d",
    required: false,
    type: Boolean,
    description: "僅顯示支援網頁即時互動播放 Live2D 之換裝",
  })
  @ApiQuery({ name: "page", required: false, type: Number, description: "頁碼（預設 1）" })
  @ApiQuery({
    name: "pageSize",
    required: false,
    type: Number,
    description: "每頁筆數（預設 36，上限 250）",
  })
  @ApiOkResponse({ description: "分頁換裝列表" })
  async listSkins(@Query() rawQuery: Record<string, unknown>) {
    const num = (v: unknown) => {
      if (v === undefined || v === "") return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };
    const page = Math.max(1, num(rawQuery.page) ?? 1);
    const pageSize = Math.max(1, Math.min(250, num(rawQuery.pageSize) ?? 36));
    const nonDefaultOnly =
      rawQuery.nonDefaultOnly === undefined
        ? true
        : rawQuery.nonDefaultOnly !== "false" && rawQuery.nonDefaultOnly !== false;
    const hasLive2d = rawQuery.hasLive2d === "true" || rawQuery.hasLive2d === true;

    return this.shipsService.listSkinsGallery({
      q: typeof rawQuery.q === "string" && rawQuery.q.trim() ? rawQuery.q.trim() : undefined,
      tag: num(rawQuery.tag),
      illustratorId: num(rawQuery.illustratorId),
      voiceActorId: num(rawQuery.voiceActorId),
      nonDefaultOnly,
      hasLive2d,
      page,
      pageSize,
    });
  }

  @Get("voices/search")
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "台服繁體中文語音台詞全文檢索（「聽台詞找老婆」）" })
  @ApiQuery({ name: "q", required: true, description: "台詞關鍵字（例：指揮官、紅茶、大笨蛋）" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "頁碼（預設 1）" })
  @ApiQuery({ name: "pageSize", required: false, type: Number, description: "每頁筆數（預設 30）" })
  @ApiOkResponse({ description: "符合台詞之換裝與艦船結果" })
  async searchVoices(@Query() rawQuery: Record<string, unknown>) {
    const q = typeof rawQuery.q === "string" ? rawQuery.q.trim() : "";
    const page = Math.max(1, Number(rawQuery.page) || 1);
    const pageSize = Math.max(1, Math.min(60, Number(rawQuery.pageSize) || 30));
    return this.shipsService.searchSkinVoices({ q, page, pageSize });
  }

  @Get(":skinId/voices")
  @Header("Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800")
  @ApiOperation({ summary: "取得指定換裝的台服繁體中文語音台詞" })
  @ApiParam({ name: "skinId", type: Number, description: "換裝 skin_id" })
  @ApiOkResponse({ description: "台服繁中語音台詞物件" })
  @ApiNotFoundResponse({ description: "找不到該換裝語音" })
  async getVoices(@Param("skinId", ParseIntPipe) skinId: number) {
    return this.shipsService.getSkinVoices(skinId);
  }
}
