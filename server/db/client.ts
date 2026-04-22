import mysql from "mysql2/promise";
import { drizzle } from "drizzle-orm/mysql2";

declare global {
  var __lasSalsasMysqlPool: mysql.Pool | undefined;
}

function getConnectionString() {
  const value = process.env.DATABASE_URL;
  if (!value) {
    throw new Error("DATABASE_URL is required to use the Las Salsas database.");
  }
  return value;
}

function getPool() {
  if (!globalThis.__lasSalsasMysqlPool) {
    globalThis.__lasSalsasMysqlPool = mysql.createPool({
      uri: getConnectionString(),
      connectionLimit: 10,
    });
  }

  return globalThis.__lasSalsasMysqlPool;
}

export const db = drizzle(getPool());
