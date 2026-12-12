import { type PostgresJsDatabase, drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.js";

export type AzurBuilderDb = PostgresJsDatabase<typeof schema>;

export interface CreateDbOptions {
  /** 連線池上限（API/Bot 預設 5；Sync 預設 3） */
  max?: number;
  /** Neon Pooled (PgBouncer) 需設為 false */
  prepare?: boolean;
}

export function createDb(connectionString: string, options: CreateDbOptions = {}) {
  const isPooled =
    connectionString.includes("-pooler") || connectionString.includes("pgbouncer=true");
  const sqlClient = postgres(connectionString, {
    max: options.max ?? 5,
    prepare: options.prepare ?? !isPooled,
    idle_timeout: 20,
    connect_timeout: 15,
  });

  const db = drizzle(sqlClient, { schema });
  return { db, sqlClient };
}
