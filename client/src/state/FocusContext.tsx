import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { focusApi } from '../api/focus';
import { ApiError } from '../api/client';
import { settingsApi } from '../api/settings';
import type { FocusMode, FocusSessionView } from '../types/api';
import { useToast } from './ToastContext';

export interface StartFocusRequest {
  mode: FocusMode;
  planned_minutes: number;
  task_id?: string | null;
  project_id?: string | null;
  notes?: string;
}

interface PendingConflict {
  activeSession: FocusSessionView;
  pendingStart: StartFocusRequest;
}

interface FocusContextValue {
  session: FocusSessionView | null;
  isLoading: boolean;
  elapsedSeconds: number;
  remainingSeconds: number;
  isOvertime: boolean;
  conflict: PendingConflict | null;
  clearConflict: () => void;
  startSession: (req: StartFocusRequest) => Promise<boolean>;
  pauseSession: () => Promise<void>;
  resumeSession: () => Promise<void>;
  completeSession: (notes?: string) => Promise<void>;
  cancelSession: () => Promise<void>;
  resolveConflictCompleteAndStart: () => Promise<void>;
  resolveConflictCancelAndStart: () => Promise<void>;
  refetchActive: () => Promise<void>;
}

const FocusContext = createContext<FocusContextValue | null>(null);

function computeLiveSeconds(session: FocusSessionView | null, nowMs: number): { elapsed: number; remaining: number } {
  if (!session) return { elapsed: 0, remaining: 0 };
  let elapsed = session.actual_seconds;
  if (session.status === 'running' && session.last_resumed_at) {
    const resumedMs = Date.parse(session.last_resumed_at);
    if (!Number.isNaN(resumedMs)) {
      elapsed += Math.max(0, Math.floor((nowMs - resumedMs) / 1000));
    }
  } else {
    elapsed = session.elapsed_seconds;
  }
  const plannedSeconds = session.planned_minutes * 60;
  const remaining = Math.max(0, plannedSeconds - elapsed);
  return { elapsed, remaining };
}

export function formatSecondsClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playCompletionChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.5);
  } catch {
    // Ignore audio errors in headless/restricted environments
  }
}

export function FocusProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [conflict, setConflict] = useState<PendingConflict | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');
  const chimePlayedForIdRef = useRef<string | null>(null);

  const { data: activeData, isLoading, refetch } = useQuery({
    queryKey: ['focus', 'active'],
    queryFn: () => focusApi.getActive(),
    refetchOnWindowFocus: true,
  });

  const { data: settingsData } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  const session = activeData?.session ?? null;
  const { elapsed: elapsedSeconds, remaining: remainingSeconds } = computeLiveSeconds(session, nowMs);
  const isOvertime = Boolean(session && remainingSeconds === 0 && elapsedSeconds > session.planned_minutes * 60);

  // Sync on visibilitychange
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
        void refetch();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [refetch]);

  // 1s tick while running
  useEffect(() => {
    if (session?.status !== 'running') return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [session?.status, session?.id, session?.last_resumed_at]);

  // Update document.title while running
  useEffect(() => {
    if (session?.status === 'running') {
      const label = session.task_title || (session.mode === 'focus' ? 'Focus' : 'Break');
      document.title = `${formatSecondsClock(remainingSeconds)} • ${label} — Dayframe`;
    } else {
      document.title = 'Dayframe — Daily Execution & Deep Work';
    }
  }, [session?.status, session?.task_title, session?.mode, remainingSeconds]);

  // Notify when countdown reaches 0
  useEffect(() => {
    if (
      session &&
      session.status === 'running' &&
      remainingSeconds === 0 &&
      chimePlayedForIdRef.current !== session.id
    ) {
      chimePlayedForIdRef.current = session.id;
      if (settingsData?.settings?.sound_enabled !== false) {
        playCompletionChime();
      }
      setLiveAnnouncement('Focus timer reached zero. Ready to complete session.');
      showToast('Timer finished! Complete your session to log time.', 'success');
    }
  }, [session, remainingSeconds, settingsData?.settings?.sound_enabled, showToast]);

  const invalidateFocus = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['focus'] }),
      queryClient.invalidateQueries({ queryKey: ['tasks'] }),
      queryClient.invalidateQueries({ queryKey: ['task'] }),
      queryClient.invalidateQueries({ queryKey: ['analytics'] }),
    ]);
  }, [queryClient]);

  const startSession = useCallback(
    async (req: StartFocusRequest): Promise<boolean> => {
      try {
        const res = await focusApi.start(req);
        queryClient.setQueryData(['focus', 'active'], { session: res.session });
        setNowMs(Date.now());
        chimePlayedForIdRef.current = null;
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          const activeFromErr = (err.details?.activeSession as FocusSessionView | undefined) ?? session;
          if (activeFromErr) {
            setConflict({ activeSession: activeFromErr, pendingStart: req });
          } else {
            await refetch();
            showToast('Another focus session is already active.', 'error');
          }
          return false;
        }
        showToast(err instanceof Error ? err.message : 'Failed to start timer', 'error');
        return false;
      }
    },
    [queryClient, refetch, session, showToast],
  );

  const pauseSession = useCallback(async () => {
    if (!session) return;
    try {
      const res = await focusApi.pause(session.id);
      queryClient.setQueryData(['focus', 'active'], { session: res.session });
      setNowMs(Date.now());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to pause timer', 'error');
      await refetch();
    }
  }, [session, queryClient, refetch, showToast]);

  const resumeSession = useCallback(async () => {
    if (!session) return;
    try {
      const res = await focusApi.resume(session.id);
      queryClient.setQueryData(['focus', 'active'], { session: res.session });
      setNowMs(Date.now());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to resume timer', 'error');
      await refetch();
    }
  }, [session, queryClient, refetch, showToast]);

  const completeSession = useCallback(
    async (notes?: string) => {
      if (!session) return;
      try {
        await focusApi.complete(session.id, notes);
        queryClient.setQueryData(['focus', 'active'], { session: null });
        await invalidateFocus();
        showToast('Focus session completed!', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to complete timer', 'error');
        await refetch();
      }
    },
    [session, queryClient, invalidateFocus, refetch, showToast],
  );

  const cancelSession = useCallback(async () => {
    if (!session) return;
    try {
      await focusApi.cancel(session.id);
      queryClient.setQueryData(['focus', 'active'], { session: null });
      await invalidateFocus();
      showToast('Session cancelled.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to cancel timer', 'error');
      await refetch();
    }
  }, [session, queryClient, invalidateFocus, refetch, showToast]);

  const resolveConflictCompleteAndStart = useCallback(async () => {
    if (!conflict) return;
    const { activeSession, pendingStart } = conflict;
    try {
      await focusApi.complete(activeSession.id);
      const res = await focusApi.start(pendingStart);
      queryClient.setQueryData(['focus', 'active'], { session: res.session });
      setNowMs(Date.now());
      chimePlayedForIdRef.current = null;
      setConflict(null);
      await invalidateFocus();
      showToast('Previous session completed and new timer started.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not switch sessions', 'error');
    }
  }, [conflict, queryClient, invalidateFocus, showToast]);

  const resolveConflictCancelAndStart = useCallback(async () => {
    if (!conflict) return;
    const { activeSession, pendingStart } = conflict;
    try {
      await focusApi.cancel(activeSession.id);
      const res = await focusApi.start(pendingStart);
      queryClient.setQueryData(['focus', 'active'], { session: res.session });
      setNowMs(Date.now());
      chimePlayedForIdRef.current = null;
      setConflict(null);
      await invalidateFocus();
      showToast('Previous session cancelled and new timer started.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not switch sessions', 'error');
    }
  }, [conflict, queryClient, invalidateFocus, showToast]);

  return (
    <FocusContext.Provider
      value={{
        session,
        isLoading,
        elapsedSeconds,
        remainingSeconds,
        isOvertime,
        conflict,
        clearConflict: () => setConflict(null),
        startSession,
        pauseSession,
        resumeSession,
        completeSession,
        cancelSession,
        resolveConflictCompleteAndStart,
        resolveConflictCancelAndStart,
        refetchActive: async () => {
          await refetch();
        },
      }}
    >
      {children}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
    </FocusContext.Provider>
  );
}

export function useFocus() {
  const ctx = useContext(FocusContext);
  if (!ctx) {
    throw new Error('useFocus must be used within FocusProvider');
  }
  return ctx;
}
