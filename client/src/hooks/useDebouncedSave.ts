import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export function useDebouncedSave<T>(
  saveFn: (value: T, signal?: AbortSignal) => Promise<void>,
  delayMs = 600,
) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const timerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const pendingValueRef = useRef<T | null>(null);
  const hasPendingRef = useRef(false);
  const saveFnRef = useRef(saveFn);
  saveFnRef.current = saveFn;

  const executeSave = useCallback(async (val: T) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    hasPendingRef.current = false;
    pendingValueRef.current = null;
    setStatus('saving');
    try {
      await saveFnRef.current(val, controller.signal);
      if (!controller.signal.aborted) {
        setStatus('saved');
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setStatus('error');
    }
  }, []);

  const scheduleSave = useCallback(
    (value: T) => {
      pendingValueRef.current = value;
      hasPendingRef.current = true;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (hasPendingRef.current && pendingValueRef.current !== null) {
          void executeSave(pendingValueRef.current);
        }
      }, delayMs);
    },
    [delayMs, executeSave],
  );

  const flushSave = useCallback(
    async (explicitValue?: T) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (explicitValue !== undefined) {
        await executeSave(explicitValue);
      } else if (hasPendingRef.current && pendingValueRef.current !== null) {
        await executeSave(pendingValueRef.current);
      }
    },
    [executeSave],
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (hasPendingRef.current && pendingValueRef.current !== null) {
        void saveFnRef.current(pendingValueRef.current);
        hasPendingRef.current = false;
      }
    };
  }, []);

  return { status, setStatus, scheduleSave, flushSave };
}
