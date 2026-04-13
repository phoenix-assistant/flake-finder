import { describe, it, expect } from 'vitest';
import { computeFlakinessScore } from '../src/scorer.js';
import type { StoredResult } from '../src/types.js';

function makeResults(
  pattern: (0 | 1)[],
  baseTimestamp = Date.now() - 30 * 86400 * 1000
): StoredResult[] {
  return pattern.map((passed, i) => ({
    id: i + 1,
    testId: 'test:example',
    name: 'example test',
    suite: 'suite',
    passed,
    duration: 100,
    timestamp: baseTimestamp + i * 3600 * 1000,
    runId: `run-${i}`,
    commitSha: undefined,
    errorMessage: undefined,
  }));
}

describe('Bayesian Flakiness Scorer', () => {
  it('returns 0 score for all-pass', () => {
    const results = makeResults([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    const score = computeFlakinessScore(results);
    expect(score.score).toBeLessThan(20);
    expect(score.passes).toBe(10);
    expect(score.failures).toBe(0);
  });

  it('returns high score for mostly-failing', () => {
    const results = makeResults([0, 0, 1, 0, 0, 1, 0, 0, 0, 1]);
    const score = computeFlakinessScore(results);
    expect(score.score).toBeGreaterThan(40);
    expect(score.failures).toBe(7);
  });

  it('returns moderate score for truly flaky (50/50)', () => {
    const results = makeResults([1, 0, 1, 0, 1, 0, 1, 0, 1, 0]);
    const score = computeFlakinessScore(results);
    expect(score.score).toBeGreaterThan(20);
    expect(score.score).toBeLessThan(80);
  });

  it('has lower confidence for single result', () => {
    const r1 = makeResults([0]); // 1 fail
    const r10 = makeResults([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); // 10 fails
    const s1 = computeFlakinessScore(r1);
    const s10 = computeFlakinessScore(r10);
    // More data should push score higher (more confident)
    expect(s10.score).toBeGreaterThan(s1.score);
  });

  it('throws on empty results', () => {
    expect(() => computeFlakinessScore([])).toThrow();
  });

  it('score is between 0 and 100', () => {
    const results = makeResults([0, 1, 0, 1, 0, 1, 0, 1]);
    const score = computeFlakinessScore(results);
    expect(score.score).toBeGreaterThanOrEqual(0);
    expect(score.score).toBeLessThanOrEqual(100);
  });

  it('recent failures weighted more than old ones', () => {
    // Pattern 1: old failures, recent passes
    const now = Date.now();
    const oldFails: StoredResult[] = [0, 0, 0, 0, 0].map((_, i) => ({
      id: i,
      testId: 'test:x',
      name: 'x',
      passed: 0,
      duration: 0,
      timestamp: now - (90 - i) * 86400 * 1000, // 90 days ago
      runId: `r${i}`,
      suite: undefined,
      commitSha: undefined,
      errorMessage: undefined,
    }));
    const recentPasses: StoredResult[] = [1, 1, 1, 1, 1].map((_, i) => ({
      id: 10 + i,
      testId: 'test:x',
      name: 'x',
      passed: 1,
      duration: 0,
      timestamp: now - i * 86400 * 1000, // last 5 days
      runId: `r${10 + i}`,
      suite: undefined,
      commitSha: undefined,
      errorMessage: undefined,
    }));

    const mixed = [...oldFails, ...recentPasses];
    const score = computeFlakinessScore(mixed, now);
    // Should be low because recent passes dominate due to decay
    expect(score.score).toBeLessThan(30);
  });
});
