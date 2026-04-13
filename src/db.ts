import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import type { TestResult, StoredResult } from './types.js';

export function getDefaultDbPath(): string {
  return resolve(process.cwd(), '.flake-finder', 'results.db');
}

export function openDb(dbPath?: string): Database.Database {
  const path = dbPath ?? getDefaultDbPath();
  mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma('journal_mode = WAL');
  initSchema(db);
  return db;
}

function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS results (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      testId TEXT NOT NULL,
      name TEXT NOT NULL,
      suite TEXT,
      passed INTEGER NOT NULL,
      duration REAL NOT NULL,
      timestamp INTEGER NOT NULL,
      runId TEXT NOT NULL,
      commitSha TEXT,
      errorMessage TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_results_testId ON results(testId);
    CREATE INDEX IF NOT EXISTS idx_results_timestamp ON results(timestamp);
    CREATE INDEX IF NOT EXISTS idx_results_runId ON results(runId);
  `);
}

export function insertResults(db: Database.Database, results: TestResult[]): void {
  const insert = db.prepare(`
    INSERT INTO results (testId, name, suite, passed, duration, timestamp, runId, commitSha, errorMessage)
    VALUES (@testId, @name, @suite, @passed, @duration, @timestamp, @runId, @commitSha, @errorMessage)
  `);
  const insertMany = db.transaction((rows: TestResult[]) => {
    for (const row of rows) {
      insert.run({ ...row, passed: row.passed ? 1 : 0 });
    }
  });
  insertMany(results);
}

export function getResultsForTest(db: Database.Database, testId: string): StoredResult[] {
  return db
    .prepare('SELECT * FROM results WHERE testId = ? ORDER BY timestamp ASC')
    .all(testId) as StoredResult[];
}

export function getAllTestIds(db: Database.Database): string[] {
  return (db.prepare('SELECT DISTINCT testId FROM results').all() as { testId: string }[]).map(
    (r) => r.testId
  );
}

export function getResultsGroupedByTest(db: Database.Database): Map<string, StoredResult[]> {
  const rows = db
    .prepare('SELECT * FROM results ORDER BY testId, timestamp ASC')
    .all() as StoredResult[];
  const map = new Map<string, StoredResult[]>();
  for (const row of rows) {
    const list = map.get(row.testId) ?? [];
    list.push(row);
    map.set(row.testId, list);
  }
  return map;
}

export function getTotalStats(db: Database.Database): {
  totalTests: number;
  totalRuns: number;
  totalResults: number;
  earliestRun: number | null;
  latestRun: number | null;
} {
  const r = db
    .prepare(
      `SELECT
        COUNT(DISTINCT testId) as totalTests,
        COUNT(DISTINCT runId) as totalRuns,
        COUNT(*) as totalResults,
        MIN(timestamp) as earliestRun,
        MAX(timestamp) as latestRun
      FROM results`
    )
    .get() as {
    totalTests: number;
    totalRuns: number;
    totalResults: number;
    earliestRun: number | null;
    latestRun: number | null;
  };
  return r;
}
