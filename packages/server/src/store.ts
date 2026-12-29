import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SCHEMA_VERSION, type SaveGame } from '@threshold/shared';

export interface SaveRow { id: string; name: string; updatedAt: string; tier: number; hours: number; schemaVersion: number }
export const KEEP_BACKUPS = 10;

/** SQLite persistence. Rows hold the save as JSON; the previous JSON is copied to save_backups before risky overwrites. */
export class Store {
  private db: DatabaseSync;
  /** saves already backed up (or created) by this process, so routine autosaves do not churn the backup list */
  private opened = new Set<string>();
  constructor(dataDir: string) {
    mkdirSync(dataDir, { recursive: true });
    this.db = new DatabaseSync(join(dataDir, 'threshold.sqlite'));
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS saves(id TEXT PRIMARY KEY, name TEXT NOT NULL, updated_at TEXT NOT NULL, schema_version INTEGER NOT NULL, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS save_backups(n INTEGER PRIMARY KEY AUTOINCREMENT, save_id TEXT NOT NULL, created_at TEXT NOT NULL, schema_version INTEGER NOT NULL, reason TEXT NOT NULL, json TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS save_backups_by_save ON save_backups(save_id, n);`);
  }
  list(): SaveRow[] {
    return this.db.prepare(`SELECT id, name, updated_at AS updatedAt, schema_version AS schemaVersion,
      COALESCE(json_extract(json,'$.base.tier'),0) AS tier, ROUND(COALESCE(json_extract(json,'$.worldTime'),0)/3600.0, 2) AS hours
      FROM saves ORDER BY updated_at DESC`).all().map(r => ({ ...r })) as unknown as SaveRow[];
  }
  has(id: string) { return !!this.db.prepare('SELECT 1 FROM saves WHERE id=?').get(id); }
  json(id: string): string | null { return (this.db.prepare('SELECT json FROM saves WHERE id=?').get(id) as { json: string } | undefined)?.json ?? null; }
  backups(id: string): { n: number; schemaVersion: number; reason: string; json: string }[] {
    return this.db.prepare('SELECT n, schema_version AS schemaVersion, reason, json FROM save_backups WHERE save_id=? ORDER BY n DESC').all(id) as never;
  }
  /** Call when a lobby opens a save: its next write is preceded by a backup of what was there. */
  open(id: string) { this.opened.delete(id); }
  put(s: SaveGame) {
    const json = JSON.stringify(s), now = new Date().toISOString();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const old = this.db.prepare('SELECT schema_version AS v, json FROM saves WHERE id=?').get(s.id) as { v: number; json: string } | undefined;
      if (old && (old.v < SCHEMA_VERSION || !this.opened.has(s.id))) {
        this.db.prepare('INSERT INTO save_backups(save_id, created_at, schema_version, reason, json) VALUES(?,?,?,?,?)').run(s.id, now, old.v, old.v < SCHEMA_VERSION ? 'migration' : 'session', old.json);
        // the newest pre-migration copy survives pruning on top of the last KEEP_BACKUPS
        this.db.prepare(`DELETE FROM save_backups WHERE save_id=? AND n NOT IN (SELECT n FROM save_backups WHERE save_id=? ORDER BY n DESC LIMIT ?)
          AND n NOT IN (SELECT n FROM save_backups WHERE save_id=? AND reason='migration' ORDER BY n DESC LIMIT 1)`).run(s.id, s.id, KEEP_BACKUPS, s.id);
      }
      this.db.prepare(`INSERT INTO saves(id,name,updated_at,schema_version,json) VALUES(?,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET name=excluded.name, updated_at=excluded.updated_at, schema_version=excluded.schema_version, json=excluded.json`)
        .run(s.id, s.name, now, s.schemaVersion, json);
      this.db.exec('COMMIT');
      this.opened.add(s.id);
    } catch (e) { this.db.exec('ROLLBACK'); throw e; }
  }
  /** Store an un-migrated document verbatim (tests, manual recovery). */
  putRaw(id: string, name: string, schemaVersion: number, json: string) {
    this.db.prepare('INSERT OR REPLACE INTO saves(id,name,updated_at,schema_version,json) VALUES(?,?,?,?,?)').run(id, name, new Date().toISOString(), schemaVersion, json);
  }
  /** The row goes away; its last state stays in save_backups so a mistaken delete is recoverable by hand. */
  delete(id: string): boolean {
    const old = this.db.prepare('SELECT schema_version AS v, json FROM saves WHERE id=?').get(id) as { v: number; json: string } | undefined;
    if (!old) return false;
    this.db.prepare('INSERT INTO save_backups(save_id, created_at, schema_version, reason, json) VALUES(?,?,?,?,?)').run(id, new Date().toISOString(), old.v, 'deleted', old.json);
    this.db.prepare('DELETE FROM saves WHERE id=?').run(id);
    this.opened.delete(id);
    return true;
  }
  freshId() { return randomUUID(); }
  close() { this.db.close(); }
}
