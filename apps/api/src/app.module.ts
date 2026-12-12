import { Module } from "@nestjs/common";
import { ChaptersController, ItemsController } from "./chapters/chapters.controller";
import { ChaptersService } from "./chapters/chapters.service";
import { DatabaseModule } from "./db/database.module";
import { EquipmentsController, SpweaponsController } from "./equipments/equipments.controller";
import { EquipmentsService } from "./equipments/equipments.service";
import { FleetsController } from "./fleets/fleets.controller";
import { FleetsService } from "./fleets/fleets.service";
import { MetaController } from "./meta/meta.controller";
import { ShipsController, SkinsController } from "./ships/ships.controller";
import { ShipsService } from "./ships/ships.service";

@Module({
  imports: [DatabaseModule],
  controllers: [
    MetaController,
    ShipsController,
    SkinsController,
    EquipmentsController,
    SpweaponsController,
    FleetsController,
    ChaptersController,
    ItemsController,
  ],
  providers: [ShipsService, EquipmentsService, FleetsService, ChaptersService],
})
export class AppModule {}
