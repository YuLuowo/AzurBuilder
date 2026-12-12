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
