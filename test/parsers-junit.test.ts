import { describe, it, expect } from 'vitest';
import { parseJUnitXml } from '../src/parsers/junit.js';

const BASIC_JUNIT = `<?xml version="1.0" encoding="UTF-8"?>
<testsuites>
  <testsuite name="com.example.MyTest" timestamp="2024-01-15T10:00:00" tests="3" failures="1">
    <testcase name="testAlwaysPasses" classname="com.example.MyTest" time="0.123"/>
    <testcase name="testFlaky" classname="com.example.MyTest" time="0.456">
      <failure message="AssertionError">Expected true but was false</failure>
    </testcase>
    <testcase name="testSkipped" classname="com.example.MyTest" time="0">
      <skipped/>
    </testcase>
  </testsuite>
</testsuites>`;

describe('JUnit XML Parser', () => {
  it('parses basic JUnit XML', () => {
    const results = parseJUnitXml(BASIC_JUNIT, 'run-1');
    expect(results).toHaveLength(2); // skipped excluded
    expect(results[0].name).toBe('testAlwaysPasses');
    expect(results[0].passed).toBe(true);
    expect(results[0].duration).toBeCloseTo(123);
    expect(results[1].name).toBe('testFlaky');
    expect(results[1].passed).toBe(false);
    expect(results[1].errorMessage).toBeTruthy();
  });

  it('sets testId to classname#name', () => {
    const results = parseJUnitXml(BASIC_JUNIT, 'run-1');
    expect(results[0].testId).toBe('com.example.MyTest#testAlwaysPasses');
  });

  it('handles empty XML', () => {
    const results = parseJUnitXml('<testsuites></testsuites>', 'run-1');
    expect(results).toHaveLength(0);
  });

  it('handles testsuite without testsuites wrapper', () => {
    const xml = `<testsuite name="MySuite" tests="1">
      <testcase name="t1" classname="Cls" time="1.0"/>
    </testsuite>`;
    const results = parseJUnitXml(xml, 'run-1');
    expect(results).toHaveLength(1);
    expect(results[0].passed).toBe(true);
  });

  it('attaches commitSha and runId', () => {
    const results = parseJUnitXml(BASIC_JUNIT, 'run-abc', 'deadbeef');
    expect(results[0].runId).toBe('run-abc');
    expect(results[0].commitSha).toBe('deadbeef');
  });
});
