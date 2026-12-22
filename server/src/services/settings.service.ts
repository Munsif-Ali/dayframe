import type { DatabaseSync } from 'node:sqlite';
import { withTransaction } from '../db/connection.js';
import type { SettingsMap } from '../types/domain.js';

export const DEFAULT_SETTINGS: SettingsMap = {
  theme: 'system',
  default_focus_minutes: 25,
  default_short_break_minutes: 5,
  default_long_break_minutes: 15,
  sound_enabled: true,
  week_starts_on: 'monday'
};

export function getSettings(db: DatabaseSync): SettingsMap {
  const rows = db
    .prepare('SELECT key, value FROM settings')
    .all() as unknown as Array<{ key: string; value: string }>;

  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    if (row.key in DEFAULT_SETTINGS) {
      try {
        merged[row.key] = JSON.parse(row.value);
      } catch {
        // Ignore malformed JSON and keep default
      }
    }
  }

  return merged as unknown as SettingsMap;
}

export function updateSettings(
  db: DatabaseSync,
  patch: Partial<SettingsMap>
): SettingsMap {
  return withTransaction(db, () => {
    const now = new Date().toISOString();
    const stmt = db.prepare(
      `INSERT INTO settings (key, value, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    );

    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined && key in DEFAULT_SETTINGS) {
        stmt.run(key, JSON.stringify(value), now);
      }
    }

    return getSettings(db);
  });
}
