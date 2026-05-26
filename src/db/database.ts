import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { App } from "electron";
import { DEFAULT_SETTINGS } from "../shared/types/settings";
import type { VocabularyCategory } from "../shared/types/vocabulary";

let db: Database.Database | null = null;

function runMigrations(database: Database.Database): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS recordings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      audio_file_path TEXT NOT NULL,
      duration_seconds REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'idle'
        CHECK(status IN ('idle', 'recording', 'processing', 'complete', 'error'))
    );

    CREATE TABLE IF NOT EXISTS transcripts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      recording_id INTEGER REFERENCES recordings(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      title TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      raw_text TEXT NOT NULL DEFAULT '',
      edited_text TEXT NOT NULL DEFAULT '',
      engine TEXT NOT NULL DEFAULT 'mock',
      processing_time_ms INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS vocabulary (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phrase TEXT NOT NULL UNIQUE,
      pronunciation_hint TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Other',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS corrections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      misheard_text TEXT NOT NULL,
      corrected_text TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      case_insensitive INTEGER NOT NULL DEFAULT 1,
      whole_word INTEGER NOT NULL DEFAULT 1,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  addColumnIfMissing(database, "transcripts", "title", "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(database, "transcripts", "notes", "TEXT NOT NULL DEFAULT ''");
  database.prepare("INSERT OR IGNORE INTO schema_migrations (version) VALUES (1)").run();

  const insertStmt = database.prepare(`
    INSERT INTO settings (key, value)
    VALUES (@key, @value)
    ON CONFLICT(key) DO NOTHING
  `);

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    insertStmt.run({ key, value: String(value) });
  }

  seedStarterVocabulary(database);
}

function addColumnIfMissing(
  database: Database.Database,
  tableName: string,
  columnName: string,
  columnDefinition: string
): void {
  const columns = database.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  const hasColumn = columns.some((column) => column.name === columnName);
  if (!hasColumn) {
    database.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDefinition}`);
  }
}

interface StarterVocabularyEntry {
  phrase: string;
  category: VocabularyCategory;
}

const STARTER_VOCABULARY: StarterVocabularyEntry[] = [
  { phrase: "Flomaton Famous", category: "Plant Variety" },
  { phrase: "Mechelle", category: "Person" },
  { phrase: "WeatherGrow", category: "App/Product" },
  { phrase: "FigGrow", category: "App/Product" },
  { phrase: "GardenWyze", category: "App/Product" },
  { phrase: "NurseryFlow", category: "App/Product" },
  { phrase: "VoxLedger", category: "App/Product" },
  { phrase: "FigBid", category: "App/Product" },
  { phrase: "Square", category: "Business" },
  { phrase: "Open-Meteo", category: "Technical" },
  { phrase: "Alabama nursery license", category: "Business" },
  { phrase: "4x9 tree pot", category: "Technical" },
  { phrase: "LSU Purple", category: "Plant Variety" },
  { phrase: "LSU Champagne", category: "Plant Variety" },
  { phrase: "LSU Gold", category: "Plant Variety" },
  { phrase: "Black Madeira", category: "Plant Variety" },
  { phrase: "Col de Dame Noir", category: "Plant Variety" },
  { phrase: "Ronde de Bordeaux", category: "Plant Variety" },
  { phrase: "Pakistan Mulberry", category: "Plant Variety" },
  { phrase: "pawpaw", category: "Plant Variety" },
  { phrase: "persimmon", category: "Plant Variety" },
  { phrase: "scion wood", category: "Technical" },
  { phrase: "rootstock", category: "Technical" },
  { phrase: "grafting", category: "Technical" },
  { phrase: "cuttings", category: "Technical" },
  { phrase: "air layering", category: "Technical" }
];

function seedStarterVocabulary(database: Database.Database): void {
  const insert = database.prepare(`
    INSERT INTO vocabulary (phrase, category)
    VALUES (@phrase, @category)
    ON CONFLICT(phrase) DO NOTHING
  `);
  const runSeed = database.transaction(() => {
    for (const entry of STARTER_VOCABULARY) {
      insert.run(entry);
    }
  });
  runSeed();
}

export function initDatabase(app: App): Database.Database {
  if (db) {
    return db;
  }

  const dbDir = path.join(app.getPath("userData"), "db");
  fs.mkdirSync(dbDir, { recursive: true });

  const dbPath = path.join(dbDir, "voxledger.sqlite");
  db = new Database(dbPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  runMigrations(db);

  return db;
}

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error("Database has not been initialized.");
  }
  return db;
}
