import { describe, it, expect } from 'vitest';
import { parseJestJson } from '../src/parsers/jest.js';
import { parsePytestJson, parseGenericJson } from '../src/parsers/pytest.js';

const JEST_JSON = JSON.stringify({
  startTime: 1705312800000,
  testResults: [
    {
      testFilePath: '/app/src/__tests__/MyTest.test.ts',
      perfStats: { start: 1705312800000, end: 1705312801000 },
      testResults: [
        {
          fullName: 'MyComponent renders correctly',
          title: 'renders correctly',
          ancestorTitles: ['MyComponent'],
          status: 'passed',
          duration: 42,
          failureMessages: [],
        },
        {
          fullName: 'MyComponent handles error',
          title: 'handles error',
          ancestorTitles: ['MyComponent'],
          status: 'failed',
          duration: 10,
          failureMessages: ['Error: expected true to be false'],
        },
        {
          fullName: 'MyComponent skipped test',
          title: 'skipped test',
          ancestorTitles: ['MyComponent'],
          status: 'pending',
          duration: 0,
          failureMessages: [],
        },
      ],
    },
  ],
});

const PYTEST_JSON = JSON.stringify({
  created: 1705312800,
  tests: [
    { nodeid: 'tests/test_foo.py::test_passes', outcome: 'passed', duration: 0.1 },
    { nodeid: 'tests/test_foo.py::test_fails', outcome: 'failed', duration: 0.05, call: { longrepr: 'AssertionError' } },
    { nodeid: 'tests/test_foo.py::test_skip', outcome: 'skipped', duration: 0 },
    { nodeid: 'tests/test_foo.py::test_xfailed', outcome: 'xfailed', duration: 0.02 },
  ],
});

describe('Jest JSON Parser', () => {
  it('parses Jest JSON output', () => {
    const results = parseJestJson(JEST_JSON, 'run-1');
    expect(results).toHaveLength(2); // pending excluded
    expect(results[0].name).toBe('MyComponent renders correctly');
    expect(results[0].passed).toBe(true);
    expect(results[1].passed).toBe(false);
    expect(results[1].errorMessage).toContain('expected true');
  });

  it('sets testId to filePath#fullName', () => {
    const results = parseJestJson(JEST_JSON, 'run-1');
    expect(results[0].testId).toContain('MyTest.test.ts#');
  });
});

describe('pytest JSON Parser', () => {
  it('parses pytest JSON report', () => {
    const results = parsePytestJson(PYTEST_JSON, 'run-1');
    expect(results).toHaveLength(3); // skipped excluded
    expect(results[0].passed).toBe(true);
    expect(results[1].passed).toBe(false);
    expect(results[1].errorMessage).toBe('AssertionError');
    expect(results[2].passed).toBe(true); // xfailed treated as pass
  });

  it('converts duration from seconds to ms', () => {
    const results = parsePytestJson(PYTEST_JSON, 'run-1');
    expect(results[0].duration).toBeCloseTo(100); // 0.1s → 100ms
  });
});

describe('Generic JSON Parser', () => {
  it('parses generic JSON array', () => {
    const json = JSON.stringify([
      { testId: 'test:foo', passed: true, duration: 50, timestamp: 1705312800000 },
      { testId: 'test:bar', passed: false, duration: 20 },
    ]);
    const results = parseGenericJson(json, 'run-1');
    expect(results).toHaveLength(2);
    expect(results[0].passed).toBe(true);
    expect(results[1].passed).toBe(false);
    expect(results[0].timestamp).toBe(1705312800000);
  });
});
