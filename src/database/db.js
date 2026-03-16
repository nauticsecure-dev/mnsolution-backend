import sqlite3 from "sqlite3";
import { open } from "sqlite";

let dbPromise;

export function getDb() {
  if (!dbPromise) {
    dbPromise = open({
      filename: "./src/database/database.db",
      driver: sqlite3.Database,
    });
  }

  return dbPromise;
}
