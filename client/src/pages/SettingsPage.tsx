import React, { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import { ioApi } from '../api/io';
import { settingsApi } from '../api/settings';
import { useTheme } from '../state/ThemeContext';
import { useToast } from '../state/ToastContext';
import type { Settings, ThemeMode } from '../types/api';
import { LoadingSkeleton } from '../components/common/LoadingSkeleton';

export function SettingsPage() {
  const queryClient = useQueryClient();
  const { setTheme } = useTheme();
  const { showToast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.get(),
  });

  const [form, setForm] = useState<Settings | null>(null);
  const [saving, setSaving] = useState(false);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);

  useEffect(() => {
    if (data?.settings) {
      setForm(data.settings);
    }
  }, [data?.settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await settingsApi.update(form);
      setTheme(res.settings.theme);
      await queryClient.invalidateQueries({ queryKey: ['settings'] });
      showToast('Settings saved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const res = await ioApi.importJson(importMode, parsed);
      await queryClient.invalidateQueries();
      const msg = `Imported (${res.mode}): ${res.summary.projects.imported} projects, ${res.summary.tasks.imported} tasks, ${res.summary.notes.imported} notes, ${res.summary.focus_sessions.imported} focus sessions.`;
      setImportResult(msg);
      showToast('Workspace backup imported.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid backup JSON file';
      setImportResult(`Import failed: ${msg}`);
      showToast(msg, 'error');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  if (isLoading || !form) {
    return <LoadingSkeleton variant="rows" count={4} />;
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Settings</h1>
        <p className="text-sm text-text-secondary">Appearance, focus timer presets, and data portability</p>
      </div>

      {/* Preferences Form */}
      <form
        onSubmit={handleSaveSettings}
        className="space-y-4 rounded-xl border border-border bg-surface p-5 shadow-sm"
      >
        <h2 className="text-base font-semibold text-text-primary">Preferences</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pref-theme" className="block text-xs font-medium text-text-secondary">
              Theme
            </label>
            <select
              id="pref-theme"
              value={form.theme}
              onChange={(e) => {
                const next = e.target.value as ThemeMode;
                setForm({ ...form, theme: next });
                setTheme(next);
              }}
              className="mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            >
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-week" className="block text-xs font-medium text-text-secondary">
              Week Starts On
            </label>
            <select
              id="pref-week"
              value={form.week_starts_on}
              onChange={(e) =>
                setForm({ ...form, week_starts_on: e.target.value as 'monday' | 'sunday' })
              }
              className="mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-text-primary"
            >
              <option value="monday">Monday</option>
              <option value="sunday">Sunday</option>
            </select>
          </div>

          <div>
            <label htmlFor="pref-focus" className="block text-xs font-medium text-text-secondary">
              Default Focus (minutes)
            </label>
            <input
              id="pref-focus"
              type="number"
              min={1}
              max={180}
              value={form.default_focus_minutes}
              onChange={(e) =>
                setForm({ ...form, default_focus_minutes: Number(e.target.value) || 25 })
              }
              className="mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-text-primary"
            />
          </div>

          <div>
            <label htmlFor="pref-short-break" className="block text-xs font-medium text-text-secondary">
              Short Break (minutes)
            </label>
            <input
              id="pref-short-break"
              type="number"
              min={1}
              max={60}
              value={form.default_short_break_minutes}
              onChange={(e) =>
                setForm({ ...form, default_short_break_minutes: Number(e.target.value) || 5 })
              }
              className="mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-text-primary"
            />
          </div>

          <div>
            <label htmlFor="pref-long-break" className="block text-xs font-medium text-text-secondary">
              Long Break (minutes)
            </label>
            <input
              id="pref-long-break"
              type="number"
              min={1}
              max={60}
              value={form.default_long_break_minutes}
              onChange={(e) =>
                setForm({ ...form, default_long_break_minutes: Number(e.target.value) || 15 })
              }
              className="mt-1 w-full rounded-lg border border-border bg-canvas px-3 py-2 font-mono text-sm text-text-primary"
            />
          </div>

          <div className="flex items-center pt-5">
            <label className="flex items-center gap-2 text-sm text-text-primary cursor-pointer">
              <input
                type="checkbox"
                checked={form.sound_enabled}
                onChange={(e) => setForm({ ...form, sound_enabled: e.target.checked })}
                className="rounded border-border"
              />
              Play chime when timer completes
            </label>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-accent-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Export / Import */}
      <div className="space-y-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
        <h2 className="text-base font-semibold text-text-primary">Data Export &amp; Restore</h2>

        <div className="flex flex-wrap gap-3">
          <a
            href={ioApi.exportJsonUrl}
            download
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-canvas px-3.5 py-2 text-sm font-medium text-text-primary hover:bg-subtle"
          >
            <Download className="h-4 w-4 text-accent-primary" />
            Export Workspace (JSON)
          </a>

          <a
            href={ioApi.exportMarkdownUrl}
            download
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-canvas px-3.5 py-2 text-sm font-medium text-text-primary hover:bg-subtle"
          >
            <Download className="h-4 w-4 text-accent-success" />
            Export Notes (Markdown ZIP)
          </a>
        </div>

        <div className="border-t border-border pt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-text-secondary">
              Restore Mode:
              <select
                value={importMode}
                onChange={(e) => setImportMode(e.target.value as 'merge' | 'replace')}
                className="ml-2 rounded-md border border-border bg-canvas px-2 py-1 text-xs text-text-primary"
              >
                <option value="merge">Merge (skip existing IDs)</option>
                <option value="replace">Replace (clean restore)</option>
              </select>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-accent-primary px-3.5 py-2 text-xs font-medium text-white hover:opacity-90">
              <Upload className="h-3.5 w-3.5" />
              <span>{importing ? 'Importing...' : 'Import JSON Backup'}</span>
              <input
                type="file"
                accept="application/json,.json"
                disabled={importing}
                onChange={(e) => void handleImportFile(e)}
                className="sr-only"
              />
            </label>
          </div>

          {importResult && (
            <p className="rounded-lg border border-border bg-canvas px-3 py-2 text-xs text-text-primary">
              {importResult}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
