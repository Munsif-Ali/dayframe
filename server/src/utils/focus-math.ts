import type { FocusStatus } from '../types/domain.js';

export interface FocusTimingInput {
  status: FocusStatus;
  actual_seconds: number;
  last_resumed_at: string | null;
}

export function computeElapsedSeconds(
  session: FocusTimingInput,
  nowMs: number = Date.now()
): number {
  if (session.status === 'running' && session.last_resumed_at) {
    const resumedMs = Date.parse(session.last_resumed_at);
    if (Number.isFinite(resumedMs)) {
      const delta = Math.max(0, Math.floor((nowMs - resumedMs) / 1000));
      return session.actual_seconds + delta;
    }
  }
  return session.actual_seconds;
}

export function computeRemainingSeconds(
  plannedMinutes: number,
  elapsedSeconds: number
): number {
  return Math.max(0, plannedMinutes * 60 - elapsedSeconds);
}

export function computeFocusMinutesIncrement(actualSeconds: number): number {
  return actualSeconds >= 30 ? Math.max(1, Math.round(actualSeconds / 60)) : 0;
}
