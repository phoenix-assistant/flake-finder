import { Command } from 'commander';
import { trackCommand } from './commands/track.js';
import { reportCommand } from './commands/report.js';
import { quarantineCommand } from './commands/quarantine.js';
import { statsCommand } from './commands/stats.js';
import { ciIngestCommand, ciCheckCommand, ciCommentCommand } from './commands/ci.js';

const program = new Command();

program
  .name('flake-finder')
  .description('Detect, score, and quarantine flaky tests in your CI pipeline')
  .version('0.1.0');

// ── track ────────────────────────────────────────────────────────────────────
program
  .command('track <file>')
  .description('Ingest test results from JUnit XML, Jest JSON, or pytest JSON')
  .option('-f, --format <format>', 'Parser format: junit|jest|pytest|generic|auto', 'auto')
  .option('-r, --run-id <id>', 'Override run ID (default: random UUID)')
  .option('-c, --commit <sha>', 'Commit SHA for this run')
  .option('--db <path>', 'Path to SQLite database')
  .action(trackCommand);

// ── report ───────────────────────────────────────────────────────────────────
program
  .command('report')
  .description('Analyze stored results and output a flakiness report')
  .option('--format <format>', 'Output format: table|json|markdown', 'table')
  .option('--threshold <n>', 'Only show tests with score > N', '0')
  .option('--limit <n>', 'Max number of tests to show')
  .option('--db <path>', 'Path to SQLite database')
  .action(reportCommand);

// ── quarantine ───────────────────────────────────────────────────────────────
program
  .command('quarantine')
  .description('Generate quarantine config for flaky tests')
  .option('--threshold <n>', 'Flakiness score threshold', '20')
  .option('--format <format>', 'Output format: jest|pytest|junit|all', 'all')
  .option('--dry-run', 'Preview without generating output')
  .option('--db <path>', 'Path to SQLite database')
  .action(quarantineCommand);

// ── stats ────────────────────────────────────────────────────────────────────
program
  .command('stats')
  .description('Show dashboard summary of tracked tests')
  .option('--threshold <n>', 'Flakiness score threshold for "flaky" classification', '10')
  .option('--db <path>', 'Path to SQLite database')
  .action(statsCommand);

// ── ci ───────────────────────────────────────────────────────────────────────
const ci = program.command('ci').description('CI-optimized commands');

ci.command('ingest <file>')
  .description('Ingest test results (alias for track with CI-friendly output)')
  .option('-f, --format <format>', 'Parser format: junit|jest|pytest|generic|auto', 'auto')
  .option('-c, --commit <sha>', 'Commit SHA')
  .option('--db <path>', 'Path to SQLite database')
  .action(ciIngestCommand);

ci.command('check')
  .description('Fail CI (exit 1) if new flaky tests are detected')
  .option('--threshold <n>', 'Flakiness score threshold', '20')
  .option('--db <path>', 'Path to SQLite database')
  .action(ciCheckCommand);

ci.command('comment')
  .description('Generate GitHub PR comment with flaky test summary (prints to stdout)')
  .option('--threshold <n>', 'Flakiness score threshold', '10')
  .option('--db <path>', 'Path to SQLite database')
  .action(ciCommentCommand);

program.parse(process.argv);
