// Types
export interface TestResult {
  testId: string;
  name: string;
  suite?: string;
  passed: boolean;
  duration: number; // ms
  timestamp: number; // epoch ms
  runId: string;
  commitSha?: string;
  errorMessage?: string;
}

export interface StoredResult {
  id: number;
  testId: string;
  name: string;
  suite?: string;
  passed: number; // SQLite returns 0 or 1
  duration: number;
  timestamp: number;
  runId: string;
  commitSha?: string;
  errorMessage?: string;
}

export interface FlakinessScore {
  testId: string;
  name: string;
  suite?: string;
  score: number; // 0-100
  failureRate: number; // 0-1
  totalRuns: number;
  failures: number;
  passes: number;
  hasChangePoint: boolean;
  lastSeen: number;
}

export interface TrackOptions {
  runId?: string;
  commitSha?: string;
  dbPath?: string;
}

export interface ReportOptions {
  format: 'table' | 'json' | 'markdown';
  threshold: number;
  dbPath?: string;
  limit?: number;
}

export interface QuarantineOptions {
  threshold: number;
  dryRun: boolean;
  dbPath?: string;
  format?: 'jest' | 'pytest' | 'junit' | 'all';
}

export interface StatsOptions {
  dbPath?: string;
}
