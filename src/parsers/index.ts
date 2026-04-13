import { readFileSync } from 'fs';
import { extname } from 'path';
import type { TestResult } from '../types.js';
import { parseJUnitXml } from './junit.js';
import { parseJestJson } from './jest.js';
import { parsePytestJson, parseGenericJson } from './pytest.js';

export type ParserFormat = 'junit' | 'jest' | 'pytest' | 'generic' | 'auto';

function detectFormat(content: string, filePath: string): Exclude<ParserFormat, 'auto'> {
  const ext = extname(filePath).toLowerCase();
  if (ext === '.xml') return 'junit';

  // Try JSON detection
  try {
    const parsed = JSON.parse(content);
    if (parsed.testResults && Array.isArray(parsed.testResults)) {
      // Could be Jest (testResults with testFilePath) or pytest (tests array)
      if (parsed.testResults[0]?.testFilePath) return 'jest';
    }
    if (parsed.tests && Array.isArray(parsed.tests) && parsed.tests[0]?.nodeid) {
      return 'pytest';
    }
    if (Array.isArray(parsed) && parsed[0]?.testId !== undefined) {
      return 'generic';
    }
    // Fall back to jest if it has testResults
    if (parsed.testResults) return 'jest';
  } catch {
    // not JSON
  }

  if (content.trimStart().startsWith('<')) return 'junit';
  return 'generic';
}

export function parseFile(
  filePath: string,
  runId: string,
  options: { format?: ParserFormat; commitSha?: string; timestamp?: number } = {}
): TestResult[] {
  const content = readFileSync(filePath, 'utf8');
  const format =
    options.format === 'auto' || !options.format
      ? detectFormat(content, filePath)
      : options.format;

  switch (format) {
    case 'junit':
      return parseJUnitXml(content, runId, options.commitSha, options.timestamp);
    case 'jest':
      return parseJestJson(content, runId, options.commitSha);
    case 'pytest':
      return parsePytestJson(content, runId, options.commitSha);
    case 'generic':
      return parseGenericJson(content, runId, options.commitSha);
    default:
      throw new Error(`Unknown format: ${format}`);
  }
}
