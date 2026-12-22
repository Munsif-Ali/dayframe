import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../src/state/ToastContext';
import { FocusProvider } from '../src/state/FocusContext';
import { FocusTimerWidget } from '../src/components/focus/FocusTimerWidget';
import { ActiveSessionConflictModal } from '../src/components/focus/ActiveSessionConflictModal';
import { focusApi } from '../src/api/focus';
import { settingsApi } from '../src/api/settings';
import { ApiError } from '../src/api/client';

vi.mock('../src/api/focus', () => ({
  focusApi: {
    getActive: vi.fn(),
    start: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    complete: vi.fn(),
    cancel: vi.fn(),
  },
}));

vi.mock('../src/api/settings', () => ({
  settingsApi: {
    get: vi.fn(),
  },
}));

function renderTimer() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <FocusProvider>
          <FocusTimerWidget />
          <ActiveSessionConflictModal />
        </FocusProvider>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('FocusTimerWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(settingsApi.get).mockResolvedValue({
      settings: {
        theme: 'system',
        default_focus_minutes: 25,
        default_short_break_minutes: 5,
        default_long_break_minutes: 15,
        sound_enabled: false,
        week_starts_on: 'monday',
      },
    });
  });

  it('selects presets and renders countdown when active session starts', async () => {
    const user = userEvent.setup();
    vi.mocked(focusApi.getActive).mockResolvedValue({ session: null });
    vi.mocked(focusApi.start).mockResolvedValue({
      session: {
        id: 'sess-1',
        task_id: null,
        project_id: null,
        task_title: null,
        project_name: null,
        mode: 'focus',
        planned_minutes: 50,
        actual_seconds: 0,
        elapsed_seconds: 0,
        remaining_seconds: 3000,
        status: 'running',
        started_at: new Date().toISOString(),
        last_resumed_at: new Date().toISOString(),
        paused_at: null,
        ended_at: null,
        notes: '',
      },
    });

    renderTimer();

    const deepWorkBtn = await screen.findByRole('button', { name: '50m Deep Work' });
    await user.click(deepWorkBtn);
    expect(screen.getByText('50:00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Start Focus/i }));
    await waitFor(() => {
      expect(screen.getByTestId('timer-display')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Pause/i })).toBeInTheDocument();
  });

  it('shows ActiveSessionConflictModal on 409 Conflict', async () => {
    const user = userEvent.setup();
    vi.mocked(focusApi.getActive).mockResolvedValue({ session: null });
    vi.mocked(focusApi.start).mockRejectedValue(
      new ApiError(409, 'CONFLICT', 'Active session exists', {
        activeSession: {
          id: 'sess-active',
          task_id: null,
          project_id: null,
          task_title: 'Existing Task',
          project_name: null,
          mode: 'focus',
          planned_minutes: 25,
          actual_seconds: 60,
          elapsed_seconds: 60,
          remaining_seconds: 1440,
          status: 'paused',
          started_at: new Date().toISOString(),
          last_resumed_at: null,
          paused_at: new Date().toISOString(),
          ended_at: null,
          notes: '',
        },
      }),
    );

    renderTimer();

    await user.click(await screen.findByRole('button', { name: /Start Focus/i }));

    expect(await screen.findByText('Active Focus Session Running')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Complete Current & Start New/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cancel Current & Start New/i })).toBeInTheDocument();
  });
});
