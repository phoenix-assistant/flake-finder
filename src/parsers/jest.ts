import type { TestResult } from '../types.js';

interface JestTestResult {
  testFilePath: string;
  testResults: JestAssertionResult[];
  perfStats?: { start?: number; end?: number };
}

interface JestAssertionResult {
  fullName: string;
  title: string;
  ancestorTitles: string[];
  status: 'passed' | 'failed' | 'pending' | 'todo' | 'skipped';
  duration?: number | null;
  failureMessages?: string[];
}

interface JestJsonOutput {
  testResults: JestTestResult[];
  startTime?: number;
}

export function parseJestJson(
  json: string,
  runId: string,
  commitSha?: string
): TestResult[] {
  const output: JestJsonOutput = JSON.parse(json);
  const results: TestResult[] = [];

  for (const fileResult of output.testResults ?? []) {
    const filePath = fileResult.testFilePath ?? 'unknown';
    const fileTimestamp = fileResult.perfStats?.start ?? output.startTime ?? Date.now();

    for (const test of fileResult.testResults ?? []) {
      if (test.status === 'pending' || test.status === 'skipped' || test.status === 'todo') {
        continue;
      }

      const name = test.fullName ?? test.title;
      const suite = [filePath, ...test.ancestorTitles].join(' > ');
      const testId = `${filePath}#${name}`;
      const passed = test.status === 'passed';
      const duration = test.duration ?? 0;
      const errorMessage = test.failureMessages?.join('\n');

      results.push({
        testId,
        name,
        suite,
        passed,
        duration,
        timestamp: fileTimestamp,
        runId,
        commitSha,
        errorMessage: passed ? undefined : errorMessage,
      });
    }
  }

  return results;
}
