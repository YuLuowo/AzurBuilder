import { createFleetShareSchema } from "@azurbuilder/core";
import { BadRequestException, Body, Controller, Get, Inject, Param, Post } from "@nestjs/common";
import {
  ApiBody,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from "@nestjs/swagger";
import { FleetsService } from "./fleets.service";

@ApiTags("Fleets (隊伍配隊分享)")
@Controller("fleets")
export class FleetsController {
  constructor(@Inject(FleetsService) private readonly fleetsService: FleetsService) {}

  @Post()
  @ApiOperation({ summary: "儲存艦隊編組並產生永久短網址代碼（供 /builder/s/:slug 分享）" })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        title: { type: "string", example: "大世界自律航母軸" },
        description: { type: "string", example: "對重甲 Boss 20秒海倫娜軸" },
        payload: { type: "object" },
      },
      required: ["payload"],
    },
  })
  @ApiCreatedResponse({ description: "回傳建立好的配隊分享物件與 slug" })
  async create(@Body() body: unknown) {
    const parsed = createFleetShareSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: "配隊資料格式錯誤",
        issues: parsed.error.flatten().fieldErrors,
      });
    }
    return this.fleetsService.createShare(parsed.data);
  }

  @Get(":slug")
  @ApiOperation({ summary: "依據短網址代碼取得已分享之艦隊配置" })
  @ApiParam({ name: "slug", type: String, description: "短網址代碼" })
  @ApiOkResponse({ description: "已儲存的艦隊配置內容" })
  @ApiNotFoundResponse({ description: "找不到對應的配隊分享" })
  async getBySlug(@Param("slug") slug: string) {
    return this.fleetsService.getShare(slug);
  }
}
