import { describe, expect, it } from 'vitest';
import {
  computeElapsedSeconds,
  computeFocusMinutesIncrement,
  computeRemainingSeconds
} from '../../src/utils/focus-math.js';

describe('focus-math', () => {
  it('computes elapsed seconds for running session from last_resumed_at', () => {
    const resumedAt = new Date(1_700_000_000_000).toISOString();
    const nowMs = 1_700_000_090_000; // +90s
    const elapsed = computeElapsedSeconds(
      { status: 'running', actual_seconds: 120, last_resumed_at: resumedAt },
      nowMs
    );
    expect(elapsed).toBe(210);
  });

  it('returns persisted actual_seconds when paused or completed', () => {
    const elapsedPaused = computeElapsedSeconds(
      { status: 'paused', actual_seconds: 300, last_resumed_at: null },
      1_700_000_500_000
    );
    expect(elapsedPaused).toBe(300);
  });

  it('clamps remaining seconds at 0 on overtime', () => {
    expect(computeRemainingSeconds(25, 1600)).toBe(0);
    expect(computeRemainingSeconds(25, 600)).toBe(900);
  });

  it('applies >= 30s rounding rule for actual_focus_minutes', () => {
    expect(computeFocusMinutesIncrement(0)).toBe(0);
    expect(computeFocusMinutesIncrement(29)).toBe(0);
    expect(computeFocusMinutesIncrement(30)).toBe(1);
    expect(computeFocusMinutesIncrement(89)).toBe(1);
    expect(computeFocusMinutesIncrement(90)).toBe(2);
    expect(computeFocusMinutesIncrement(1500)).toBe(25);
  });
});
