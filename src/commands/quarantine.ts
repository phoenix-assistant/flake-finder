import chalk from 'chalk';
import { getFlakyscores } from './report.js';

export async function quarantineCommand(options: {
  threshold?: string;
  dryRun?: boolean;
  format?: string;
  db?: string;
}): Promise<void> {
  const threshold = parseFloat(options.threshold ?? '20');
  const format = options.format ?? 'all';
  const isDryRun = options.dryRun ?? false;

  const scores = getFlakyscores(options.db, threshold);

  if (scores.length === 0) {
    console.log(chalk.green(`✅ No flaky tests above threshold ${threshold}.`));
    return;
  }

  const testIds = scores.map((s) => s.testId);
  const testNames = scores.map((s) => s.name);

  if (isDryRun) {
    console.log(chalk.yellow(`\n🔍 Dry run — would quarantine ${testIds.length} test(s):\n`));
    for (const s of scores) {
      console.log(`  ${chalk.red('✗')} [${s.score.toFixed(1)}] ${s.name}`);
    }
    console.log();
  }

  if (format === 'jest' || format === 'all') {
    console.log(chalk.bold('\n📦 Jest (--testPathIgnorePatterns):'));
    const patterns = [...new Set(scores.map((s) => s.suite ?? s.testId))];
    const jestFlag = patterns.map((p) => `  "${escapeRegex(p)}"`).join(',\n');
    console.log(`--testPathIgnorePatterns \\\n${jestFlag}`);
  }

  if (format === 'pytest' || format === 'all') {
    console.log(chalk.bold('\n🐍 pytest (-k exclusion):'));
    const escaped = testNames.map((n) => `not "${n}"`).join(' and ');
    console.log(`pytest -k '${escaped}'`);
  }

  if (format === 'junit' || format === 'all') {
    console.log(chalk.bold('\n☕ JUnit (@Ignore annotations):'));
    for (const s of scores) {
      console.log(`  @Ignore("flaky: score=${s.score.toFixed(1)}")`);
      console.log(`  // ${s.name}`);
    }
  }

  if (!isDryRun) {
    console.log(
      chalk.gray(`\n  ${testIds.length} test(s) quarantined (threshold: ${threshold})\n`)
    );
  }
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
