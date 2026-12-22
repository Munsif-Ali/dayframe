import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const txDepthMap = new WeakMap<DatabaseSync, number>();

export function openDatabase(dbPath: string): DatabaseSync {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(dbPath);
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;
  `);

  return db;
}

/**
 * Executes `fn` inside an immediate SQLite transaction.
 * Supports safe nesting via SAVEPOINTs if called inside an active transaction.
 */
export function withTransaction<T>(db: DatabaseSync, fn: () => T): T {
  const depth = txDepthMap.get(db) ?? 0;

  if (depth === 0) {
    db.exec('BEGIN IMMEDIATE');
    txDepthMap.set(db, 1);
    try {
      const result = fn();
      db.exec('COMMIT');
      txDepthMap.set(db, 0);
      return result;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } finally {
        txDepthMap.set(db, 0);
      }
      throw err;
    }
  } else {
    const sp = `sp_${depth}`;
    db.exec(`SAVEPOINT ${sp}`);
    txDepthMap.set(db, depth + 1);
    try {
      const result = fn();
      db.exec(`RELEASE SAVEPOINT ${sp}`);
      txDepthMap.set(db, depth);
      return result;
    } catch (err) {
      try {
        db.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
        db.exec(`RELEASE SAVEPOINT ${sp}`);
      } finally {
        txDepthMap.set(db, depth);
      }
      throw err;
    }
  }
}
