/**
 * Bayesian flakiness scorer with exponential decay and change-point detection.
 */

import type { StoredResult, FlakinessScore } from './types.js';
import { detectChangePoint } from './algorithms/cusum.js';

export const HALF_LIFE_DAYS = 14;
const MS_PER_DAY = 86400 * 1000;

/**
 * Compute decayed weight for a result given the current time.
 * Weight = 2^(-(age_days / halfLifeDays))
 */
function decayWeight(timestamp: number, now: number, halfLifeDays: number): number {
  const ageDays = (now - timestamp) / MS_PER_DAY;
  return Math.pow(2, -(ageDays / halfLifeDays));
}

/**
 * Compute Bayesian flakiness score for a sequence of results.
 * Prior: Beta(1,1) (uniform).
 * Updates via weighted pseudo-counts.
 * Score = E[failure_rate] * confidence_weight, scaled 0-100.
 */
export function computeFlakinessScore(
  results: StoredResult[],
  now = Date.now(),
  halfLifeDays = HALF_LIFE_DAYS
): FlakinessScore {
  if (results.length === 0) {
    throw new Error('No results provided');
  }

  const first = results[0];
  const testId = first.testId;
  const name = first.name;
  const suite = first.suite;
  const lastSeen = results[results.length - 1].timestamp;

  // Check for change point — if detected, results after it may be a regression, not flakiness
  const { hasChangePoint, changePointIndex } = detectChangePoint(results);

  // If change point detected, only use results before the change point for flakiness scoring
  const relevantResults = hasChangePoint
    ? results.slice(0, changePointIndex)
    : results;

  // Bayesian update with exponential decay
  // Prior: alpha=1, beta=1 (Beta(1,1) = Uniform)
  let alpha = 1;
  let beta = 1;
  let totalWeight = 0;

  for (const r of relevantResults) {
    const w = decayWeight(r.timestamp, now, halfLifeDays);
    totalWeight += w;
    if (r.passed !== 1) {
      alpha += w;
    } else {
      beta += w;
    }
  }

  // E[failure_rate] from Beta posterior = alpha / (alpha + beta)
  const failureRate = alpha / (alpha + beta);

  // Confidence weight: more results → closer to 1
  // Using logistic-like: 1 - 1/(1 + n/5)
  const n = relevantResults.length;
  const confidenceWeight = 1 - 1 / (1 + n / 5);

  // Raw score
  const rawScore = failureRate * confidenceWeight * 100;

  // Count raw failures/passes
  let failures = 0;
  let passes = 0;
  for (const r of results) {
    if (r.passed !== 1) failures++;
    else passes++;
  }

  return {
    testId,
    name,
    suite,
    score: Math.round(rawScore * 10) / 10,
    failureRate: Math.round(failureRate * 1000) / 1000,
    totalRuns: results.length,
    failures,
    passes,
    hasChangePoint,
    lastSeen,
  };
}
