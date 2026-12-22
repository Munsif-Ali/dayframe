import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ThemeProvider } from '../src/state/ThemeContext';
import { ToastProvider } from '../src/state/ToastContext';
import { FocusProvider } from '../src/state/FocusContext';
import { CommandPalette } from '../src/components/common/CommandPalette';
import { useKeyboardShortcuts } from '../src/hooks/useKeyboardShortcuts';

vi.mock('../src/api/focus', () => ({
  focusApi: {
    getActive: vi.fn().mockResolvedValue({ session: null }),
  },
}));

vi.mock('../src/api/settings', () => ({
  settingsApi: {
    get: vi.fn().mockResolvedValue({
      settings: {
        theme: 'system',
        default_focus_minutes: 25,
        default_short_break_minutes: 5,
        default_long_break_minutes: 15,
        sound_enabled: false,
        week_starts_on: 'monday',
      },
    }),
  },
}));

function PaletteHarness() {
  const [open, setOpen] = useState(false);

  useKeyboardShortcuts({
    onToggleCommandPalette: () => setOpen((v) => !v),
    onFocusQuickCapture: () => {},
  });

  return (
    <div>
      <button type="button" data-testid="trigger-btn" onClick={() => setOpen(true)}>
        Open Palette
      </button>
      <CommandPalette open={open} onClose={() => setOpen(false)} />
    </div>
  );
}

describe('CommandPalette', () => {
  it('opens on Ctrl+K, navigates options with ArrowDown, and closes on Esc restoring focus', async () => {
    const user = userEvent.setup();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });

    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <ToastProvider>
            <FocusProvider>
              <MemoryRouter>
                <PaletteHarness />
              </MemoryRouter>
            </FocusProvider>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>,
    );

    const trigger = screen.getByTestId('trigger-btn');
    trigger.focus();
    expect(trigger).toHaveFocus();

    await user.keyboard('{Control>}k{/Control}');
    const searchInput = await screen.findByLabelText('Command Palette Search');
    expect(searchInput).toHaveFocus();

    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowDown}');
    expect(options[1]).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
