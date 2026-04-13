import { describe, it, expect } from 'vitest';
import { detectChangePoint } from '../src/algorithms/cusum.js';
import type { StoredResult } from '../src/types.js';

function makeResults(pattern: (0 | 1)[]): StoredResult[] {
  return pattern.map((passed, i) => ({
    id: i + 1,
    testId: 'test:cp',
    name: 'cp test',
    suite: undefined,
    passed,
    duration: 100,
    timestamp: Date.now() + i * 3600 * 1000,
    runId: `run-${i}`,
    commitSha: undefined,
    errorMessage: undefined,
  }));
}

describe('CUSUM Change-Point Detection', () => {
  it('detects no change point in stable pass sequence', () => {
    const results = makeResults([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    const { hasChangePoint } = detectChangePoint(results);
    expect(hasChangePoint).toBe(false);
  });

  it('detects change point in transition from pass to fail', () => {
    // First 6 pass, then 6 fail — clear regression
    const results = makeResults([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]);
    const { hasChangePoint, changePointIndex } = detectChangePoint(results);
    expect(hasChangePoint).toBe(true);
    expect(changePointIndex).toBeGreaterThan(3);
  });

  it('returns no change point for insufficient data', () => {
    const results = makeResults([0, 1, 0]);
    const { hasChangePoint } = detectChangePoint(results, { minResults: 5 });
    expect(hasChangePoint).toBe(false);
  });

  it('does not detect change point in uniformly flaky sequence', () => {
    // Alternating — no sustained shift
    const results = makeResults([1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0]);
    const { hasChangePoint } = detectChangePoint(results, { threshold: 5 });
    expect(hasChangePoint).toBe(false);
  });

  it('returns CUSUM values array of correct length', () => {
    const results = makeResults([1, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
    const { cusumValues } = detectChangePoint(results);
    expect(cusumValues).toHaveLength(results.length);
  });
});
