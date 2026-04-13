import chalk from 'chalk';
import { openDb, getTotalStats, getResultsGroupedByTest } from '../db.js';
import { computeFlakinessScore } from '../scorer.js';
import type { FlakinessScore } from '../types.js';

export async function statsCommand(options: { db?: string; threshold?: string }): Promise<void> {
  const threshold = parseFloat(options.threshold ?? '10');
  const db = openDb(options.db);
  const stats = getTotalStats(db);
  const grouped = getResultsGroupedByTest(db);
  db.close();

  const scores: FlakinessScore[] = [];
  for (const [, results] of grouped) {
    if (results.length === 0) continue;
    scores.push(computeFlakinessScore(results));
  }

  const flaky = scores.filter((s) => s.score >= threshold);
  const top10 = [...scores].sort((a, b) => b.score - a.score).slice(0, 10);

  // Newly flaky: first run within last 7 days that became flaky
  const sevenDaysAgo = Date.now() - 7 * 86400 * 1000;
  const newlyFlaky = flaky.filter((s) => s.lastSeen >= sevenDaysAgo).slice(0, 5);

  // Most improved: lowest score among tests that have run at least 10 times
  const mostImproved = scores
    .filter((s) => s.totalRuns >= 10 && s.score < threshold)
    .sort((a, b) => a.score - b.score)
    .slice(0, 5);

  console.log(chalk.bold.cyan('\n📊 Flake-Finder Stats Dashboard\n'));

  // Summary box
  console.log(`  ${chalk.bold('Total tests tracked:')}  ${chalk.white(stats.totalTests)}`);
  console.log(`  ${chalk.bold('Total test runs:')}      ${chalk.white(stats.totalRuns)}`);
  console.log(`  ${chalk.bold('Total results:')}        ${chalk.white(stats.totalResults)}`);
  console.log(
    `  ${chalk.bold('Flaky tests:')}          ${chalk.red(flaky.length)} / ${scores.length} (threshold: ${threshold})`
  );
  if (stats.earliestRun) {
    const from = new Date(stats.earliestRun).toLocaleDateString();
    const to = stats.latestRun ? new Date(stats.latestRun).toLocaleDateString() : 'now';
    console.log(`  ${chalk.bold('Date range:')}           ${from} → ${to}`);
  }
  console.log();

  if (top10.length > 0) {
    console.log(chalk.bold('🔥 Top 10 Flakiest Tests:'));
    for (const s of top10) {
      const bar = flakebar(s.score);
      console.log(`  ${bar} ${chalk.yellow(s.score.toFixed(1).padStart(5))} ${s.name}`);
    }
    console.log();
  }

  if (newlyFlaky.length > 0) {
    console.log(chalk.bold('🆕 Newly Flaky (last 7 days):'));
    for (const s of newlyFlaky) {
      console.log(`  ${chalk.red('●')} [${s.score.toFixed(1)}] ${s.name}`);
    }
    console.log();
  }

  if (mostImproved.length > 0) {
    console.log(chalk.bold('📈 Most Improved (>= 10 runs, score < threshold):'));
    for (const s of mostImproved) {
      console.log(`  ${chalk.green('●')} [${s.score.toFixed(1)}] ${s.name}`);
    }
    console.log();
  }
}

function flakebar(score: number): string {
  const filled = Math.round(score / 10);
  const bar = '█'.repeat(filled) + '░'.repeat(10 - filled);
  if (score >= 60) return chalk.red(bar);
  if (score >= 30) return chalk.yellow(bar);
  return chalk.green(bar);
}
