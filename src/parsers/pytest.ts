import type { TestResult } from '../types.js';

// pytest-json-report output format
interface PytestReport {
  created?: number;
  tests?: PytestTest[];
}

interface PytestTest {
  nodeid: string;
  outcome: 'passed' | 'failed' | 'error' | 'skipped' | 'xfailed' | 'xpassed';
  duration?: number;
  call?: { longrepr?: string };
}

// Generic JSON format: array of { testId, passed, duration?, timestamp? }
interface GenericTestRecord {
  testId: string;
  name?: string;
  suite?: string;
  passed: boolean;
  duration?: number;
  timestamp?: number;
}

export function parsePytestJson(
  json: string,
  runId: string,
  commitSha?: string
): TestResult[] {
  const report: PytestReport = JSON.parse(json);
  const results: TestResult[] = [];
  const timestamp = report.created ? report.created * 1000 : Date.now();

  for (const test of report.tests ?? []) {
    if (test.outcome === 'skipped') continue;

    const name = test.nodeid;
    const parts = test.nodeid.split('::');
    const suite = parts.slice(0, -1).join('::') || 'root';
    const passed =
      test.outcome === 'passed' || test.outcome === 'xfailed'; // xfailed = expected fail = treat as pass

    results.push({
      testId: test.nodeid,
      name,
      suite,
      passed,
      duration: (test.duration ?? 0) * 1000, // seconds → ms
      timestamp,
      runId,
      commitSha,
      errorMessage: passed ? undefined : test.call?.longrepr,
    });
  }

  return results;
}

export function parseGenericJson(
  json: string,
  runId: string,
  commitSha?: string
): TestResult[] {
  const records: GenericTestRecord[] = JSON.parse(json);
  const now = Date.now();

  return records.map((r) => ({
    testId: r.testId,
    name: r.name ?? r.testId,
    suite: r.suite,
    passed: Boolean(r.passed),
    duration: r.duration ?? 0,
    timestamp: r.timestamp ?? now,
    runId,
    commitSha,
  }));
}
