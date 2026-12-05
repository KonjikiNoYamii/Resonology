import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'data');
fs.mkdirSync(dataDir, { recursive: true });
const dbPath = path.join(dataDir, 'reso.sqlite');

// SQLite rows are dynamic by nature. We type the database boundary as records of
// `any` so callers keep strict checking in their own code without every query
// result turning into `unknown` and cascading through the analysis layer.
type DbRow = Record<string, any>;

interface TypedStatement {
  all(...params: any[]): DbRow[];
  get(...params: any[]): DbRow | undefined;
  run(...params: any[]): Database.RunResult;
}

interface TypedDatabase {
  prepare(sql: string): TypedStatement;
  exec(sql: string): void;
  pragma(source: string, options?: Record<string, unknown>): unknown;
  transaction<T extends (...args: any[]) => any>(fn: T): T;
}

const db = new Database(dbPath) as unknown as TypedDatabase;
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS game_characters (
  id TEXT PRIMARY KEY,
  game_id TEXT,
  name TEXT NOT NULL,
  rarity TEXT,
  role TEXT,
  element TEXT,
  tags TEXT DEFAULT '[]',
  resonance_data TEXT DEFAULT '[]',
  awakening_data TEXT DEFAULT '[]',
  image_url TEXT,
  notes TEXT,
  source TEXT
);

CREATE TABLE IF NOT EXISTS game_equipment (
  id TEXT PRIMARY KEY,
  game_id TEXT,
  name TEXT NOT NULL,
  rarity TEXT,
  slot TEXT NOT NULL,
  faction TEXT,
  affix_count INTEGER,
  atk INTEGER,
  hp INTEGER,
  def INTEGER,
  atk_max INTEGER,
  hp_max INTEGER,
  def_max INTEGER,
  atk_break INTEGER,
  hp_break INTEGER,
  def_break INTEGER,
  effect TEXT,
  effect_tags TEXT DEFAULT '[]',
  source TEXT,
  image_url TEXT,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS owned_characters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_character_id TEXT NOT NULL UNIQUE,
  owned INTEGER NOT NULL DEFAULT 1,
  level INTEGER DEFAULT 1,
  resonance INTEGER DEFAULT 0,
  awakening INTEGER DEFAULT 0,
  break_level INTEGER DEFAULT 0,
  affix TEXT,
  notes TEXT,
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (game_character_id) REFERENCES game_characters(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS owned_equipment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  game_equipment_id TEXT NOT NULL,
  owned INTEGER NOT NULL DEFAULT 1,
  level INTEGER DEFAULT 1,
  break_level INTEGER DEFAULT 0,
  affix TEXT,
  assigned_owned_character_id INTEGER,
  notes TEXT,
  updated_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (game_equipment_id) REFERENCES game_equipment(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_owned_character_id) REFERENCES owned_characters(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_owned_eq_game ON owned_equipment(game_equipment_id);
CREATE INDEX IF NOT EXISTS idx_owned_eq_assigned ON owned_equipment(assigned_owned_character_id);

CREATE TABLE IF NOT EXISTS wishlist (
  game_character_id TEXT PRIMARY KEY,
  priority INTEGER NOT NULL DEFAULT 3,
  notes TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (game_character_id) REFERENCES game_characters(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS banners (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  start_date TEXT,
  end_date TEXT,
  banner_type TEXT DEFAULT 'character',
  featured TEXT DEFAULT '[]',
  notes TEXT DEFAULT '',
  source TEXT DEFAULT '',
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  members TEXT NOT NULL DEFAULT '[]',
  leader_owned_character_id INTEGER,
  notes TEXT DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT
);
`);

// Lightweight migrations for databases created before game IDs were tracked.
function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!cols.some(c => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
ensureColumn('game_characters', 'game_id', 'TEXT');
ensureColumn('game_characters', 'resonance_data', "TEXT DEFAULT '[]'");
ensureColumn('game_characters', 'awakening_data', "TEXT DEFAULT '[]'");
ensureColumn('game_equipment', 'game_id', 'TEXT');
ensureColumn('game_equipment', 'image_url', 'TEXT');
ensureColumn('game_equipment', 'faction', 'TEXT');
ensureColumn('game_equipment', 'affix_count', 'INTEGER');
ensureColumn('owned_characters', 'awakening', 'INTEGER DEFAULT 0');
ensureColumn('teams', 'leader_owned_character_id', 'INTEGER');
db.exec(`
CREATE UNIQUE INDEX IF NOT EXISTS idx_game_characters_game_id ON game_characters(game_id) WHERE game_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_game_equipment_game_id ON game_equipment(game_id) WHERE game_id IS NOT NULL;
`);

export default db;
