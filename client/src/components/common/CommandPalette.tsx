import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CheckSquare,
  FileText,
  Folder,
  Inbox,
  LayoutList,
  Moon,
  Play,
  Plus,
  Search,
  Settings,
  Sun,
  TrendingUp,
} from 'lucide-react';
import { searchApi } from '../../api/search';
import { tasksApi } from '../../api/tasks';
import { notesApi } from '../../api/notes';
import { useFocus } from '../../state/FocusContext';
import { useTheme } from '../../state/ThemeContext';
import { useToast } from '../../state/ToastContext';
import { getLocalDateString } from '../../hooks/useLocalDate';

interface PaletteItem {
  id: string;
  label: string;
  subtitle?: string;
  group: string;
  icon: React.ReactNode;
  onSelect: () => void | Promise<void>;
}

export function CommandPalette({
  open,
  onClose,
  onSelectTask,
}: {
  open: boolean;
  onClose: () => void;
  onSelectTask?: (taskId: string) => void;
}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { session, startSession, pauseSession, resumeSession, completeSession } = useFocus();
  const { resolvedTheme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    } else if (previousFocusRef.current) {
      previousFocusRef.current.focus();
      previousFocusRef.current = null;
    }
  }, [open]);

  const trimmed = query.trim();
  const { data: searchData } = useQuery({
    queryKey: ['search', trimmed, 'all'],
    queryFn: () => searchApi.search({ q: trimmed, type: 'all', limit: 12 }),
    enabled: open && trimmed.length > 0,
  });

  const items: PaletteItem[] = useMemo(() => {
    const list: PaletteItem[] = [];

    if (trimmed.length > 0) {
      list.push({
        id: 'quick-create-task',
        label: `Create task "${trimmed}" in Today`,
        group: 'Quick Create',
        icon: <Plus className="h-4 w-4 text-accent-primary" />,
        onSelect: async () => {
          await tasksApi.create({ title: trimmed, scheduled_date: getLocalDateString() });
          await queryClient.invalidateQueries({ queryKey: ['tasks'] });
          showToast(`Created task "${trimmed}"`, 'success');
          onClose();
        },
      });
      list.push({
        id: 'quick-create-note',
        label: `Create note "${trimmed}"`,
        group: 'Quick Create',
        icon: <FileText className="h-4 w-4 text-accent-primary" />,
        onSelect: async () => {
          const res = await notesApi.create({ title: trimmed });
          await queryClient.invalidateQueries({ queryKey: ['notes'] });
          navigate(`/notes/${res.note.id}`);
          onClose();
        },
      });

      for (const r of searchData?.results ?? []) {
        list.push({
          id: `search-${r.entity_type}-${r.entity_id}`,
          label: r.title,
          subtitle: r.snippet || r.entity_type,
          group: `Search (${r.entity_type})`,
          icon:
            r.entity_type === 'task' ? (
              <CheckSquare className="h-4 w-4 text-accent-primary" />
            ) : r.entity_type === 'note' ? (
              <FileText className="h-4 w-4 text-accent-success" />
            ) : (
              <Folder className="h-4 w-4 text-accent-warning" />
            ),
          onSelect: () => {
            if (r.entity_type === 'task') {
              if (onSelectTask) {
                onSelectTask(r.entity_id);
              } else {
                navigate('/tasks');
              }
            } else if (r.entity_type === 'note') {
              navigate(`/notes/${r.entity_id}`);
            } else {
              navigate(`/projects/${r.entity_id}`);
            }
            onClose();
          },
        });
      }
      return list;
    }

    // Default navigation & actions
    const navItems: Array<{ id: string; label: string; to: string; icon: React.ReactNode }> = [
      { id: 'nav-today', label: 'Go to Today', to: '/today', icon: <Calendar className="h-4 w-4" /> },
      { id: 'nav-inbox', label: 'Go to Inbox', to: '/inbox', icon: <Inbox className="h-4 w-4" /> },
      { id: 'nav-upcoming', label: 'Go to Upcoming', to: '/upcoming', icon: <Calendar className="h-4 w-4" /> },
      { id: 'nav-tasks', label: 'Go to All Tasks', to: '/tasks', icon: <LayoutList className="h-4 w-4" /> },
      { id: 'nav-notes', label: 'Go to Notes', to: '/notes', icon: <FileText className="h-4 w-4" /> },
      { id: 'nav-analytics', label: 'Go to Analytics', to: '/analytics', icon: <TrendingUp className="h-4 w-4" /> },
      { id: 'nav-settings', label: 'Go to Settings', to: '/settings', icon: <Settings className="h-4 w-4" /> },
    ];

    for (const nav of navItems) {
      list.push({
        id: nav.id,
        label: nav.label,
        group: 'Navigation',
        icon: nav.icon,
        onSelect: () => {
          navigate(nav.to);
          onClose();
        },
      });
    }

    if (!session) {
      list.push({
        id: 'timer-start-25',
        label: 'Start 25m Focus Timer',
        group: 'Focus Timer',
        icon: <Play className="h-4 w-4 text-accent-primary" />,
        onSelect: async () => {
          await startSession({ mode: 'focus', planned_minutes: 25 });
          onClose();
        },
      });
    } else if (session.status === 'running') {
      list.push({
        id: 'timer-pause',
        label: 'Pause Active Timer',
        group: 'Focus Timer',
        icon: <Play className="h-4 w-4 text-accent-warning" />,
        onSelect: async () => {
          await pauseSession();
          onClose();
        },
      });
      list.push({
        id: 'timer-complete',
        label: 'Complete Active Timer',
        group: 'Focus Timer',
        icon: <CheckSquare className="h-4 w-4 text-accent-success" />,
        onSelect: async () => {
          await completeSession();
          onClose();
        },
      });
    } else if (session.status === 'paused') {
      list.push({
        id: 'timer-resume',
        label: 'Resume Active Timer',
        group: 'Focus Timer',
        icon: <Play className="h-4 w-4 text-accent-primary" />,
        onSelect: async () => {
          await resumeSession();
          onClose();
        },
      });
    }

    list.push({
      id: 'toggle-theme',
      label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Theme`,
      group: 'Preferences',
      icon: resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
      onSelect: () => {
        setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
        onClose();
      },
    });

    return list;
  }, [
    trimmed,
    searchData,
    session,
    resolvedTheme,
    navigate,
    onClose,
    onSelectTask,
    queryClient,
    showToast,
    startSession,
    pauseSession,
    resumeSession,
    completeSession,
    setTheme,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [items.length, trimmed]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (items.length === 0 ? 0 : (prev - 1 + items.length) % items.length));
    } else if (e.key === 'Enter' && items[selectedIndex]) {
      e.preventDefault();
      void items[selectedIndex].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <Search className="h-4 w-4 text-text-secondary" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search tasks, notes, projects, or type a command..."
            aria-label="Command Palette Search"
            className="flex-1 bg-transparent text-sm text-text-primary placeholder:text-text-secondary focus:outline-none"
          />
          <kbd className="rounded border border-border bg-subtle px-1.5 py-0.5 font-mono text-[11px] text-text-secondary">
            Esc
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2" role="listbox" aria-label="Command results">
          {items.length === 0 ? (
            <div className="px-3 py-8 text-center text-sm text-text-secondary">
              No matching results found.
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => void item.onSelect()}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    active ? 'bg-accent-primary/10 text-text-primary' : 'text-text-primary hover:bg-subtle'
                  }`}
                >
                  <span className="shrink-0 text-text-secondary">{item.icon}</span>
                  <span className="flex-1 truncate font-medium">{item.label}</span>
                  {item.subtitle && (
                    <span className="max-w-[180px] truncate text-xs text-text-secondary">{item.subtitle}</span>
                  )}
                  <span className="shrink-0 rounded bg-subtle px-1.5 py-0.5 text-[10px] font-medium text-text-secondary">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
