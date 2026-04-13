import chalk from 'chalk';
import { table as renderTable } from 'table';
import { openDb, getResultsGroupedByTest } from '../db.js';
import { computeFlakinessScore } from '../scorer.js';
import type { FlakinessScore, ReportOptions } from '../types.js';

export function getFlakyscores(dbPath?: string, threshold = 0): FlakinessScore[] {
  const db = openDb(dbPath);
  const grouped = getResultsGroupedByTest(db);
  db.close();

  const scores: FlakinessScore[] = [];
  for (const [, results] of grouped) {
    if (results.length === 0) continue;
    const score = computeFlakinessScore(results);
    if (score.score >= threshold) {
      scores.push(score);
    }
  }

  return scores.sort((a, b) => b.score - a.score);
}

export async function reportCommand(options: {
  format?: string;
  threshold?: string;
  limit?: string;
  db?: string;
}): Promise<void> {
  const format = (options.format ?? 'table') as ReportOptions['format'];
  const threshold = parseFloat(options.threshold ?? '0');
  const limit = options.limit ? parseInt(options.limit) : undefined;

  const scores = getFlakyscores(options.db, threshold);
  const limited = limit ? scores.slice(0, limit) : scores;

  if (limited.length === 0) {
    console.log(chalk.green('✅ No flaky tests found above threshold.'));
    return;
  }

  switch (format) {
    case 'json':
      console.log(JSON.stringify(limited, null, 2));
      break;
    case 'markdown':
      printMarkdown(limited);
      break;
    default:
      printTable(limited);
  }
}

function scoreColor(score: number): string {
  if (score >= 60) return chalk.red(score.toFixed(1));
  if (score >= 30) return chalk.yellow(score.toFixed(1));
  return chalk.green(score.toFixed(1));
}

function printTable(scores: FlakinessScore[]): void {
  console.log(chalk.bold.cyan('\n🔍 Flaky Test Report\n'));

  const header = [
    chalk.bold('Test'),
    chalk.bold('Score'),
    chalk.bold('Fail Rate'),
    chalk.bold('Runs'),
    chalk.bold('Fails'),
    chalk.bold('Change Point'),
  ];

  const rows = scores.map((s) => [
    s.name.length > 60 ? '…' + s.name.slice(-59) : s.name,
    scoreColor(s.score),
    `${(s.failureRate * 100).toFixed(1)}%`,
    String(s.totalRuns),
    chalk.red(String(s.failures)),
    s.hasChangePoint ? chalk.yellow('⚠ regression') : chalk.gray('flaky'),
  ]);

  const output = renderTable([header, ...rows], {
    border: {
      topBody: '─',
      topJoin: '┬',
      topLeft: '┌',
      topRight: '┐',
      bottomBody: '─',
      bottomJoin: '┴',
      bottomLeft: '└',
      bottomRight: '┘',
      bodyLeft: '│',
      bodyRight: '│',
      bodyJoin: '│',
      joinBody: '─',
      joinLeft: '├',
      joinRight: '┤',
      joinJoin: '┼',
    },
  });

  console.log(output);
  console.log(`  ${chalk.bold(scores.length)} flaky test(s) found`);
  console.log(
    chalk.gray(
      `  Score: 0-100 (higher = flakier) | ⚠ = regression detected, not pure flakiness\n`
    )
  );
}

function printMarkdown(scores: FlakinessScore[]): void {
  console.log('## 🔍 Flaky Test Report\n');
  console.log('| Test | Score | Fail Rate | Runs | Fails | Type |');
  console.log('|------|-------|-----------|------|-------|------|');
  for (const s of scores) {
    const type = s.hasChangePoint ? '⚠️ regression' : '🎲 flaky';
    console.log(
      `| \`${s.name}\` | ${s.score.toFixed(1)} | ${(s.failureRate * 100).toFixed(1)}% | ${s.totalRuns} | ${s.failures} | ${type} |`
    );
  }
  console.log(`\n_${scores.length} flaky test(s) found_`);
}
