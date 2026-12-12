import { equipmentQuerySchema, spweaponQuerySchema } from "@azurbuilder/core";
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
import { EquipmentsService } from "./equipments.service";

@ApiTags("Equipments (裝備圖鑑)")
@Controller("equipments")
export class EquipmentsController {
  constructor(@Inject(EquipmentsService) private readonly equipmentsService: EquipmentsService) {}

  @Get()
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "查詢台服裝備圖鑑列表（支援裝備類型、多類型與稀有度篩選）" })
  @ApiQuery({ name: "q", required: false, description: "關鍵字（裝備名稱、標籤、編號）" })
  @ApiQuery({ name: "type", required: false, type: Number, description: "單一裝備類型代碼" })
  @ApiQuery({ name: "types", required: false, description: "多裝備類型代碼（逗號分隔，例 7,8,9）" })
  @ApiQuery({ name: "rarity", required: false, type: Number, description: "稀有度（2~6）" })
  @ApiQuery({ name: "nationality", required: false, type: Number, description: "陣營代碼" })
  @ApiQuery({
    name: "hullType",
    required: false,
    type: Number,
    description: "艦種代碼（自動依 ship_type_forbidden 排除該艦種不可裝備之裝備）",
  })
  @ApiQuery({ name: "sort", required: false, enum: ["rarity", "name", "reload", "groupId"] })
  @ApiQuery({ name: "order", required: false, enum: ["asc", "desc"] })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "pageSize", required: false, type: Number })
  @ApiOkResponse({ description: "分頁裝備列表" })
  async list(@Query() rawQuery: Record<string, unknown>) {
    const parsed = equipmentQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: "裝備查詢參數格式錯誤",
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    return this.equipmentsService.listEquipments(parsed.data);
  }

  @Get(":groupId")
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "取得單一裝備完整強化鏈（+0~+13 屬性、射速與裝備技能）" })
  @ApiParam({ name: "groupId", type: Number })
  @ApiOkResponse({ description: "裝備詳情與全部強化等級" })
  @ApiNotFoundResponse({ description: "找不到對應裝備" })
  async getDetail(@Param("groupId", ParseIntPipe) groupId: number) {
    return this.equipmentsService.getEquipmentDetail(groupId);
  }
}

@ApiTags("Spweapons (特殊兵裝 / 專武)")
@Controller("spweapons")
export class SpweaponsController {
  constructor(@Inject(EquipmentsService) private readonly equipmentsService: EquipmentsService) {}

  @Get()
  @Header("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400")
  @ApiOperation({ summary: "查詢台服特殊兵裝（含專屬艦娘與兵裝技能效果）" })
  @ApiQuery({ name: "q", required: false, description: "兵裝名稱或艦船 groupId" })
  @ApiQuery({ name: "type", required: false, type: Number, description: "兵裝分類（1~10）" })
  @ApiQuery({ name: "rarity", required: false, type: Number })
  @ApiQuery({
    name: "uniqueOnly",
    required: false,
    type: Boolean,
    description: "僅顯示角色專屬兵裝",
  })
  @ApiQuery({
    name: "shipGroupId",
    required: false,
    type: Number,
    description: "篩選指定艦船專屬兵裝",
  })
  @ApiQuery({ name: "page", required: false, type: Number })
  @ApiQuery({ name: "pageSize", required: false, type: Number })
  @ApiOkResponse({ description: "分頁特殊兵裝列表" })
  async list(@Query() rawQuery: Record<string, unknown>) {
    const parsed = spweaponQuerySchema.safeParse(rawQuery);
    if (!parsed.success) {
      throw new BadRequestException({
        message: "特殊兵裝查詢參數格式錯誤",
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    return this.equipmentsService.listSpweapons(parsed.data);
  }
}
