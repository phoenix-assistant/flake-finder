# flake-finder
> Detect, score, and quarantine flaky tests before they waste your team's time.

## Problem
**Who:** Any dev team running CI (Jest, pytest, JUnit, Go test, etc.)
**Pain:** Flaky tests are the #1 CI trust killer. Teams "re-run on failure" by default — 15-30 min/dev/day wasted. CI systems report pass/fail but don't detect flakiness.
**Current solutions:** Manual tracking, Datadog CI Visibility ($$$), BuildPulse (limited). Nothing open-source that just works.

## Solution
CLI + CI plugin that tracks test results across runs, computes flakiness scores using Bayesian estimation, quarantines flaky tests, and generates weekly reports.

## Verdict
🟢 BUILD
