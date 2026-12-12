import "reflect-metadata";
import { resolve } from "node:path";
import fastifyCors from "@fastify/cors";
import { NestFactory } from "@nestjs/core";
import { FastifyAdapter, type NestFastifyApplication } from "@nestjs/platform-fastify";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { config } from "dotenv";
import { AppModule } from "./app.module";

config({ path: resolve(process.cwd(), "../../.env") });
config();

async function bootstrap() {
  const app = await NestFactory.create<NestFastifyApplication>(
    AppModule,
    new FastifyAdapter({ logger: process.env.NODE_ENV !== "production" }),
  );

  app.setGlobalPrefix("api/v1");

  const allowedOrigins = (
    process.env.CORS_ORIGINS ??
    "https://azurbuilder.com,https://www.azurbuilder.com,http://localhost:3000"
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  await app.register(fastifyCors, {
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  });

  // Swagger OpenAPI 文件（部署於 https://api.azurbuilder.com/docs）
  const swaggerConfig = new DocumentBuilder()
    .setTitle("AzurBuilder API — 碧藍航線台服資料庫")
    .setDescription(
      "提供碧藍航線台服（TW）艦船圖鑑、突破數值、換裝、技能、語音台詞與遊戲常數之 REST API。",
    )
    .setVersion("1.0.0")
    .addServer("https://api.azurbuilder.com", "Production (Railway)")
    .addServer("http://localhost:3001", "Local Development")
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("docs", app, document, {
    customSiteTitle: "AzurBuilder API Docs",
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: "list",
      filter: true,
    },
  });

  const port = Number(process.env.PORT ?? process.env.API_PORT ?? 3001);
  const host = process.env.API_HOST ?? "0.0.0.0";
  await app.listen(port, host);
  console.log(`[api] AzurBuilder API listening on http://${host}:${port}/api/v1`);
  console.log(`[api] Swagger UI available at http://${host}:${port}/docs`);
}

void bootstrap();
