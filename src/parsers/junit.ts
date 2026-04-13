import { XMLParser } from 'fast-xml-parser';
import type { TestResult } from '../types.js';

interface JUnitTestCase {
  '@_name': string;
  '@_classname'?: string;
  '@_time'?: string | number;
  failure?: { '#text'?: string } | string;
  error?: { '#text'?: string } | string;
  skipped?: unknown;
}

interface JUnitTestSuite {
  '@_name'?: string;
  '@_timestamp'?: string;
  testcase?: JUnitTestCase | JUnitTestCase[];
  testsuite?: JUnitTestSuite | JUnitTestSuite[];
}

interface JUnitRoot {
  testsuites?: { testsuite?: JUnitTestSuite | JUnitTestSuite[] };
  testsuite?: JUnitTestSuite | JUnitTestSuite[];
}

function asArray<T>(v: T | T[] | undefined): T[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function getText(v: { '#text'?: string } | string | undefined): string | undefined {
  if (!v) return undefined;
  if (typeof v === 'string') return v;
  return v['#text'];
}

export function parseJUnitXml(
  xml: string,
  runId: string,
  commitSha?: string,
  timestamp?: number
): TestResult[] {
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
  const parsed = parser.parse(xml) as JUnitRoot;

  const suites: JUnitTestSuite[] = [];

  if (parsed.testsuites?.testsuite) {
    suites.push(...asArray(parsed.testsuites.testsuite));
  } else if (parsed.testsuite) {
    suites.push(...asArray(parsed.testsuite));
  }

  const results: TestResult[] = [];
  const now = timestamp ?? Date.now();

  function processSuite(suite: JUnitTestSuite): void {
    const suiteName = suite['@_name'] ?? 'unknown';
    const suiteTimestamp = suite['@_timestamp']
      ? new Date(suite['@_timestamp']).getTime()
      : now;

    for (const tc of asArray(suite.testcase)) {
      if (tc.skipped !== undefined) continue; // skip skipped tests

      const name = tc['@_name'] ?? 'unknown';
      const classname = tc['@_classname'];
      const duration = parseFloat(String(tc['@_time'] ?? '0')) * 1000; // convert to ms
      const testId = classname ? `${classname}#${name}` : `${suiteName}#${name}`;
      const failed = tc.failure !== undefined || tc.error !== undefined;
      const errMsg =
        getText(tc.failure as { '#text'?: string } | string) ??
        getText(tc.error as { '#text'?: string } | string);

      results.push({
        testId,
        name,
        suite: classname ?? suiteName,
        passed: !failed,
        duration,
        timestamp: suiteTimestamp,
        runId,
        commitSha,
        errorMessage: errMsg,
      });
    }

    // recurse nested suites
    for (const nested of asArray(suite.testsuite)) {
      processSuite(nested);
    }
  }

  for (const suite of suites) {
    processSuite(suite);
  }

  return results;
}
