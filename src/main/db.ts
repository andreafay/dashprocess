import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import { app } from 'electron'

const DEFAULT_STAGES = [
  'Screening',
  'Technical Interview',
  'Home Assignment',
  'Final Interview',
  'Offer'
]

/** Each entry upgrades the schema by one version. Never edit an entry once shipped; add a new one. */
const MIGRATIONS: ((db: DatabaseSync) => void)[] = [
  (db) => {
    db.exec(`
      CREATE TABLE stages (
        id         INTEGER PRIMARY KEY,
        name       TEXT    NOT NULL,
        position   INTEGER NOT NULL,
        color      TEXT,
        created_at TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      CREATE TABLE processes (
        id           INTEGER PRIMARY KEY,
        company      TEXT    NOT NULL,
        role         TEXT    NOT NULL,
        stage_id     INTEGER NOT NULL REFERENCES stages(id),
        position     INTEGER NOT NULL,
        status       TEXT    NOT NULL DEFAULT 'active'
                     CHECK (status IN ('active', 'rejected', 'withdrawn')),
        remote       INTEGER NOT NULL DEFAULT 0,
        b2b          INTEGER NOT NULL DEFAULT 0,
        consulting   INTEGER NOT NULL DEFAULT 0,
        region       TEXT    NOT NULL CHECK (region IN ('italian', 'european')),
        start_date   TEXT,
        pay_min      INTEGER,
        pay_max      INTEGER,
        pay_currency TEXT    NOT NULL DEFAULT 'EUR',
        pay_period   TEXT    NOT NULL DEFAULT 'year'
                     CHECK (pay_period IN ('year', 'month', 'day', 'hour')),
        notes        TEXT    NOT NULL DEFAULT '',
        created_at   TEXT    NOT NULL DEFAULT (datetime('now')),
        updated_at   TEXT    NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX processes_stage ON processes (stage_id, position);
    `)
    const insert = db.prepare('INSERT INTO stages (name, position) VALUES (?, ?)')
    DEFAULT_STAGES.forEach((name, i) => insert.run(name, i))
  },
  (db) => {
    db.exec('CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  },
  (db) => {
    // Consulting yes/no becomes a choice between a consulting and a product company.
    db.exec(`
      ALTER TABLE processes ADD COLUMN company_type TEXT NOT NULL DEFAULT 'product'
        CHECK (company_type IN ('consulting', 'product'));
      UPDATE processes SET company_type = 'consulting' WHERE consulting = 1;
      ALTER TABLE processes DROP COLUMN consulting;
    `)
  },
  (db) => {
    db.exec("ALTER TABLE processes ADD COLUMN job_url TEXT NOT NULL DEFAULT ''")
  },
  (db) => {
    // Stages can be built-in presets with translated names. Existing stages whose name matches a
    // preset (in English or Italian, ignoring case) become that preset.
    db.exec(`
      ALTER TABLE stages ADD COLUMN preset TEXT CHECK (preset IN (
        'applied', 'screening', 'hr_interview', 'technical_interview',
        'home_assignment', 'final_interview', 'reference_check', 'offer'));
      ALTER TABLE stages ADD COLUMN renamed INTEGER NOT NULL DEFAULT 0;
    `)
    const names: [string, string[]][] = [
      ['applied', ['applied', 'candidatura inviata']],
      ['screening', ['screening']],
      ['hr_interview', ['hr interview', 'colloquio hr']],
      ['technical_interview', ['technical interview', 'colloquio tecnico']],
      ['home_assignment', ['home assignment', 'esercizio a casa']],
      ['final_interview', ['final interview', 'colloquio finale']],
      ['reference_check', ['reference check', 'verifica referenze']],
      ['offer', ['offer', 'offerta']]
    ]
    const link = db.prepare(
      `UPDATE stages SET preset = ? WHERE id = (
         SELECT id FROM stages WHERE preset IS NULL AND lower(trim(name)) IN (?, ?)
         ORDER BY position LIMIT 1)`
    )
    for (const [preset, [a, b = a]] of names) link.run(preset, a, b)
  },
  (db) => {
    // Optional rejection feedback or reason for withdrawing, for ended processes.
    db.exec("ALTER TABLE processes ADD COLUMN end_reason TEXT NOT NULL DEFAULT ''")
  },
  (db) => {
    // The recruitment agency the contract would be with, when the work is for one of its clients.
    db.exec("ALTER TABLE processes ADD COLUMN agency TEXT NOT NULL DEFAULT ''")
  }
]

let db: DatabaseSync | null = null

export function getDb(): DatabaseSync {
  if (db) return db
  const dir = app.getPath('userData')
  mkdirSync(dir, { recursive: true })
  db = new DatabaseSync(join(dir, 'hpdashboard.db'))
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;')
  migrate(db)
  return db
}

export function closeDb(): void {
  db?.close()
  db = null
}

function migrate(db: DatabaseSync): void {
  const { user_version: current } = db.prepare('PRAGMA user_version').get() as {
    user_version: number
  }
  for (let v = current; v < MIGRATIONS.length; v++) {
    transaction(db, () => {
      MIGRATIONS[v](db)
      db.exec(`PRAGMA user_version = ${v + 1}`)
    })
  }
}

export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec('BEGIN')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}
