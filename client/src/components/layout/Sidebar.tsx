import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArchiveRestore,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  Inbox,
  LayoutList,
  Plus,
  Settings,
  Sun,
  TrendingUp,
  X,
} from 'lucide-react';
import { projectsApi } from '../../api/projects';
import { useToast } from '../../state/ToastContext';

const PRIMARY_NAV = [
  { to: '/today', label: 'Today', icon: Sun },
  { to: '/inbox', label: 'Inbox', icon: Inbox },
  { to: '/upcoming', label: 'Upcoming', icon: Calendar },
  { to: '/tasks', label: 'All Tasks', icon: LayoutList },
  { to: '/notes', label: 'Notes', icon: FileText },
  { to: '/analytics', label: 'Analytics', icon: TrendingUp },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const PROJECT_COLORS = ['#4F46E5', '#059669', '#D97706', '#DC2626', '#0284C7', '#7C3AED'];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [creatingProject, setCreatingProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectColor, setNewProjectColor] = useState(PROJECT_COLORS[0]);
  const [archivedOpen, setArchivedOpen] = useState(false);

  const { data: projectsData } = useQuery({
    queryKey: ['projects', true],
    queryFn: () => projectsApi.list(true),
  });

  const allProjects = projectsData?.projects ?? [];
  const activeProjects = allProjects.filter((p) => !Boolean(p.archived));
  const archivedProjects = allProjects.filter((p) => Boolean(p.archived));

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newProjectName.trim();
    if (!name) return;
    try {
      await projectsApi.create({ name, color: newProjectColor });
      setNewProjectName('');
      setCreatingProject(false);
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      showToast(`Project "${name}" created.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create project', 'error');
    }
  };

  const handleUnarchive = async (id: string, name: string) => {
    try {
      await projectsApi.update(id, { archived: false });
      await queryClient.invalidateQueries({ queryKey: ['projects'] });
      showToast(`Restored "${name}" from archive.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to unarchive project', 'error');
    }
  };

  const navContent = (
    <div className="flex h-full flex-col bg-subtle/60 border-r border-border">
      {/* Brand header */}
      <div className="flex h-14 items-center justify-between border-b border-border px-3">
        {!collapsed && (
          <span className="text-base font-bold tracking-tight text-text-primary">
            Dayframe
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden rounded-lg p-1.5 text-text-secondary hover:bg-surface hover:text-text-primary lg:inline-flex"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-text-secondary hover:bg-surface lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Nav */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-1" aria-label="Primary navigation">
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-accent-primary/10 text-accent-primary'
                    : 'text-text-secondary hover:bg-surface hover:text-text-primary'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          );
        })}

        {/* Active Projects */}
        {!collapsed && (
          <div className="pt-4">
            <div className="flex items-center justify-between px-2.5 py-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Projects
              </span>
              <button
                type="button"
                onClick={() => setCreatingProject((v) => !v)}
                aria-label="New project"
                title="New project"
                className="rounded p-0.5 text-text-secondary hover:bg-surface hover:text-text-primary"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            {creatingProject && (
              <form onSubmit={handleCreateProject} className="mt-1.5 space-y-2 rounded-lg border border-border bg-surface p-2">
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="Project name..."
                  aria-label="New project name"
                  autoFocus
                  className="w-full rounded border border-border bg-canvas px-2 py-1 text-xs text-text-primary"
                />
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    {PROJECT_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewProjectColor(c)}
                        aria-label={`Color ${c}`}
                        className={`h-4 w-4 rounded-full ${
                          newProjectColor === c ? 'ring-2 ring-accent-primary ring-offset-1' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    className="rounded bg-accent-primary px-2 py-0.5 text-xs font-medium text-white"
                  >
                    Add
                  </button>
                </div>
              </form>
            )}

            <div className="mt-1 space-y-0.5">
              {activeProjects.map((p) => (
                <NavLink
                  key={p.id}
                  to={`/projects/${p.id}`}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    `flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-sm transition-colors ${
                      isActive
                        ? 'bg-accent-primary/10 font-medium text-accent-primary'
                        : 'text-text-secondary hover:bg-surface hover:text-text-primary'
                    }`
                  }
                >
                  <span className="flex items-center gap-2 truncate">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: p.color }}
                    />
                    <span className="truncate">{p.name}</span>
                  </span>
                  {p.active_task_count > 0 && (
                    <span className="font-mono text-xs tabular-nums text-text-secondary">
                      {p.active_task_count}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>

            {/* Collapsible Archived Projects */}
            {archivedProjects.length > 0 && (
              <div className="mt-4 border-t border-border pt-2">
                <button
                  type="button"
                  onClick={() => setArchivedOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-text-secondary hover:text-text-primary"
                >
                  <span>Archived Projects ({archivedProjects.length})</span>
                  {archivedOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                </button>
                {archivedOpen && (
                  <div className="mt-1 space-y-1">
                    {archivedProjects.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-1 rounded-lg px-2.5 py-1 text-xs text-text-secondary"
                      >
                        <span className="truncate">{p.name}</span>
                        <button
                          type="button"
                          onClick={() => void handleUnarchive(p.id, p.name)}
                          aria-label={`Unarchive ${p.name}`}
                          title="Unarchive"
                          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-accent-primary hover:bg-surface"
                        >
                          <ArchiveRestore className="h-3 w-3" />
                          Unarchive
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-16' : 'w-[240px]'
        }`}
      >
        {navContent}
      </aside>

      {/* Mobile/Tablet overlay drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-black/40 lg:hidden"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <aside className="h-full w-64 bg-surface shadow-xl">{navContent}</aside>
        </div>
      )}
    </>
  );
}
