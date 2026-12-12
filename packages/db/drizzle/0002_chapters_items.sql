CREATE TABLE IF NOT EXISTS "items" (
  "item_id" integer PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "desc" text,
  "type" integer DEFAULT 0 NOT NULL,
  "rarity" integer DEFAULT 1 NOT NULL,
  "icon_key" text DEFAULT '' NOT NULL,
  "icon_path" text,
  "usage" text,
  "is_virtual" boolean DEFAULT false NOT NULL,
  "search_text" text DEFAULT '' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "items_type_idx" ON "items" ("type");
CREATE INDEX IF NOT EXISTS "items_rarity_idx" ON "items" ("rarity");

CREATE TABLE IF NOT EXISTS "chapters" (
  "chapter_id" integer PRIMARY KEY NOT NULL,
  "chapter_code" text NOT NULL,
  "name" text NOT NULL,
  "profiles" text,
  "map_id" integer NOT NULL,
  "act_id" integer DEFAULT 0 NOT NULL,
  "category" text NOT NULL,
  "unlock_level" integer DEFAULT 1 NOT NULL,
  "entry_oil" integer DEFAULT 10 NOT NULL,
  "oil_limit_mob" integer DEFAULT 0 NOT NULL,
  "oil_limit_boss" integer DEFAULT 0 NOT NULL,
  "oil_limit_sub" integer DEFAULT 0 NOT NULL,
  "air_dominance" integer DEFAULT 0 NOT NULL,
  "best_air_dominance" integer DEFAULT 0 NOT NULL,
  "boss_level" integer DEFAULT 0 NOT NULL,
  "mob_level_min" integer DEFAULT 0 NOT NULL,
  "mob_level_max" integer DEFAULT 0 NOT NULL,
  "boss_exp" integer DEFAULT 0 NOT NULL,
  "drop_ship_group_ids" integer[] DEFAULT '{}' NOT NULL,
  "drop_item_ids" integer[] DEFAULT '{}' NOT NULL,
  "search_text" text DEFAULT '' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "chapters_category_idx" ON "chapters" ("category");
CREATE INDEX IF NOT EXISTS "chapters_map_id_idx" ON "chapters" ("map_id");
