import { chapterQuerySchema, itemQuerySchema } from "@azurbuilder/core";
import { BadRequestException, Controller, Get, Header, Inject, Query } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { ChaptersService } from "./chapters.service";

@ApiTags("Chapters (關卡掉落表)")
@Controller("chapters")
export class ChaptersController {
  constructor(@Inject(ChaptersService) private readonly chaptersService: ChaptersService) {}

  @Get()
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({
    summary: "查詢台服主線、困難與活動關卡掉落表（支援關卡號、艦船名、設計圖反查）",
  })
  @ApiQuery({
    name: "q",
    required: false,
    description: "關鍵字（關卡如 3-4 / 14-4、艦船名如 赤城、道具名）",
  })
  @ApiQuery({
    name: "category",
    required: false,
    enum: ["normal", "hard", "event"],
    description: "關卡分類（normal=主線普通, hard=主線困難, event=活動關卡）",
  })
  @ApiQuery({ name: "mapId", required: false, type: Number, description: "章節號（主線 1~15）" })
  @ApiQuery({
    name: "shipGroupId",
    required: false,
    type: Number,
    description: "依掉落艦船 groupId 反查所有可打撈關卡",
  })
  @ApiQuery({
    name: "itemId",
    required: false,
    type: Number,
    description: "依掉落道具/設計圖 itemId 反查關卡",
  })
  @ApiQuery({ name: "page", required: false, type: Number, description: "頁碼（預設 1）" })
  @ApiQuery({ name: "pageSize", required: false, type: Number, description: "每頁筆數（預設 40）" })
  @ApiOkResponse({ description: "分頁關卡與完整掉落表" })
  async list(@Query() rawQuery: Record<string, unknown>) {
    const parsed = chapterQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: "關卡查詢參數格式錯誤",
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    return this.chaptersService.listChapters(parsed.data);
  }
}

@ApiTags("Items (道具圖鑑)")
@Controller("items")
export class ItemsController {
  constructor(@Inject(ChaptersService) private readonly chaptersService: ChaptersService) {}

  @Get()
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "查詢台服道具與裝備設計圖圖鑑（支援分類、稀有度與關鍵字篩選）" })
  @ApiQuery({ name: "q", required: false, description: "道具名稱、說明或 ID" })
  @ApiQuery({
    name: "type",
    required: false,
    type: Number,
    description:
      "道具分類代碼（9=裝備設計圖, 7=改造圖紙, 5=科技箱, 4=強化部件, 10=技能教材, 12=科研藍圖）",
  })
  @ApiQuery({ name: "rarity", required: false, type: Number, description: "稀有度（1~6）" })
  @ApiQuery({ name: "page", required: false, type: Number, description: "頁碼（預設 1）" })
  @ApiQuery({ name: "pageSize", required: false, type: Number, description: "每頁筆數（預設 48）" })
  @ApiOkResponse({ description: "分頁道具列表" })
  async list(@Query() rawQuery: Record<string, unknown>) {
    const parsed = itemQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: "道具查詢參數格式錯誤",
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    return this.chaptersService.listItems(parsed.data);
  }
}
