/**
 * CUSUM (Cumulative Sum) change-point detection for pass/fail sequences.
 * Detects if a test has shifted from passing to consistently failing (regression),
 * as opposed to randomly flipping (flakiness).
 */

import type { StoredResult } from '../types.js';

export interface ChangePointResult {
  hasChangePoint: boolean;
  changePointIndex: number; // index in results array where change was detected (-1 if none)
  cusumValues: number[];
}

/**
 * Run CUSUM on a sequence of test results.
 * Maps pass→0, fail→1. Detects if the running mean shifts significantly upward.
 *
 * Uses Page's CUSUM: S_t = max(0, S_{t-1} + (x_t - mu_0 - k))
 * where mu_0 = baseline failure rate, k = slack (sensitivity)
 * Threshold h: if S_t > h, change detected.
 */
export function detectChangePoint(
  results: StoredResult[],
  options: {
    slack?: number;    // k — sensitivity, default 0.3
    threshold?: number; // h — detection threshold, default 3
    minResults?: number; // minimum results to consider, default 5
  } = {}
): ChangePointResult {
  const { slack = 0.3, threshold = 3, minResults = 5 } = options;

  if (results.length < minResults) {
    return { hasChangePoint: false, changePointIndex: -1, cusumValues: [] };
  }

  // Encode: 1 = failure, 0 = pass
  const values: number[] = results.map((r) => (r.passed !== 1 ? 1 : 0));

  // Estimate baseline failure rate from first half
  const halfIdx = Math.floor(values.length / 2);
  const baseline = values.slice(0, halfIdx).reduce((a: number, b: number) => a + b, 0) / halfIdx;

  // CUSUM upward
  const cusum: number[] = [];
  let S = 0;
  let changePointIndex = -1;

  for (let i = 0; i < values.length; i++) {
    S = Math.max(0, S + values[i] - baseline - slack);
    cusum.push(S);
    if (S > threshold && changePointIndex === -1) {
      changePointIndex = i;
    }
  }

  return {
    hasChangePoint: changePointIndex !== -1,
    changePointIndex,
    cusumValues: cusum,
  };
}
