CREATE TABLE IF NOT EXISTS "equipments" (
  "group_id" integer PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "desc" text,
  "type" integer NOT NULL,
  "rarity" integer NOT NULL,
  "nationality" integer DEFAULT 0 NOT NULL,
  "tech" integer DEFAULT 0 NOT NULL,
  "icon_key" text NOT NULL,
  "icon_path" text,
  "speciality" text,
  "labels" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "part_main" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "part_sub" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "ship_type_forbidden" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "skill_ids" integer[] DEFAULT '{}' NOT NULL,
  "max_level" integer DEFAULT 1 NOT NULL,
  "max_enhance_label" text DEFAULT '+0' NOT NULL,
  "base_reload_sec" real,
  "max_attrs" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "max_damage_text" text,
  "search_text" text DEFAULT '' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "equipments_type_idx" ON "equipments" ("type");
CREATE INDEX IF NOT EXISTS "equipments_rarity_idx" ON "equipments" ("rarity");
CREATE INDEX IF NOT EXISTS "equipments_nationality_idx" ON "equipments" ("nationality");

CREATE TABLE IF NOT EXISTS "equipment_levels" (
  "equip_id" integer PRIMARY KEY NOT NULL,
  "group_id" integer NOT NULL REFERENCES "equipments"("group_id") ON DELETE CASCADE,
  "level" integer NOT NULL,
  "enhance_label" text NOT NULL,
  "attrs" jsonb DEFAULT '{}'::jsonb NOT NULL,
  "damage_text" text,
  "reload_sec" real,
  "weapon_ids" integer[] DEFAULT '{}' NOT NULL,
  "anti_siren" integer DEFAULT 0 NOT NULL
);

CREATE INDEX IF NOT EXISTS "equipment_levels_group_id_idx" ON "equipment_levels" ("group_id");

CREATE TABLE IF NOT EXISTS "spweapons" (
  "group_id" integer PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "desc" text,
  "type" integer NOT NULL,
  "rarity" integer NOT NULL,
  "icon_key" text NOT NULL,
  "icon_path" text,
  "unique_ship_group_id" integer DEFAULT 0 NOT NULL,
  "usability" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "attr_1" text,
  "val_1" integer DEFAULT 0 NOT NULL,
  "val_1_random" integer DEFAULT 0 NOT NULL,
  "attr_2" text,
  "val_2" integer DEFAULT 0 NOT NULL,
  "val_2_random" integer DEFAULT 0 NOT NULL,
  "effect_skill_id" integer,
  "skill_upgrade" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "max_level" integer DEFAULT 1 NOT NULL,
  "search_text" text DEFAULT '' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "spweapons_unique_ship_idx" ON "spweapons" ("unique_ship_group_id");
CREATE INDEX IF NOT EXISTS "spweapons_type_idx" ON "spweapons" ("type");

CREATE TABLE IF NOT EXISTS "fleet_shares" (
  "slug" text PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "payload" jsonb NOT NULL,
  "view_count" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
