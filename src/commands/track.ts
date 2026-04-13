import { randomUUID } from 'crypto';
import { openDb, insertResults } from '../db.js';
import { parseFile, type ParserFormat } from '../parsers/index.js';
import type { TrackOptions } from '../types.js';

export async function trackCommand(
  file: string,
  options: { runId?: string; commit?: string; format?: string; db?: string }
): Promise<void> {
  const runId = options.runId ?? randomUUID();
  const commitSha = options.commit ?? process.env['GIT_COMMIT'] ?? process.env['GITHUB_SHA'];
  const format = (options.format ?? 'auto') as ParserFormat;

  const trackOptions: TrackOptions = {
    runId,
    commitSha,
    dbPath: options.db,
  };

  console.log(`📥 Parsing ${file} (format: ${format})...`);

  let results;
  try {
    results = parseFile(file, runId, { format, commitSha });
  } catch (err) {
    console.error(`❌ Failed to parse file: ${(err as Error).message}`);
    process.exit(1);
  }

  if (results.length === 0) {
    console.warn('⚠️  No test results found in file.');
    return;
  }

  const db = openDb(trackOptions.dbPath);
  insertResults(db, results);
  db.close();

  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;

  console.log(`✅ Tracked ${results.length} tests (${passed} passed, ${failed} failed)`);
  console.log(`   Run ID: ${runId}`);
  if (commitSha) console.log(`   Commit: ${commitSha}`);
}
