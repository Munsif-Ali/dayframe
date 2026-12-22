import React, { useState } from 'react';
import { ArrowRight, Clock, ListChecks, Play } from 'lucide-react';
import type { TaskDetail, TaskStatus } from '../../types/api';
import { PriorityBadge } from '../common/PriorityBadge';

const COLUMNS: Array<{ status: TaskStatus; title: string }> = [
  { status: 'todo', title: 'Todo' },
  { status: 'in_progress', title: 'In Progress' },
  { status: 'done', title: 'Done' },
];

export function TaskKanbanView({
  tasks,
  onMoveStatus,
  onSelect,
  onStartFocus,
}: {
  tasks: TaskDetail[];
  onMoveStatus: (task: TaskDetail, status: TaskStatus) => void;
  onSelect: (taskId: string) => void;
  onStartFocus?: (task: TaskDetail) => void;
}) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const handleDrop = (e: React.DragEvent, targetStatus: TaskStatus) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDraggedTaskId(null);
    if (!id) return;
    const task = tasks.find((t) => t.id === id);
    if (task && task.status !== targetStatus) {
      onMoveStatus(task, targetStatus);
    }
  };

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.status);
        return (
          <div
            key={col.status}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDrop(e, col.status)}
            className="flex min-h-[320px] flex-col rounded-xl border border-border bg-subtle/50 p-3"
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-text-secondary">
                {col.title}
              </h3>
              <span className="rounded-full bg-surface px-2 py-0.5 font-mono text-xs font-medium text-text-secondary">
                {colTasks.length}
              </span>
            </div>

            <div className="flex-1 space-y-2.5">
              {colTasks.map((task) => {
                const totalSub = task.subtasks?.length ?? 0;
                const doneSub = task.subtasks?.filter((s) => Boolean(s.completed)).length ?? 0;
                const otherStatuses = COLUMNS.filter((c) => c.status !== task.status);

                return (
                  <div
                    key={task.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedTaskId(task.id);
                      e.dataTransfer.setData('text/plain', task.id);
                    }}
                    className="rounded-lg border border-border bg-surface p-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelect(task.id)}
                        className="text-left text-sm font-medium text-text-primary hover:text-accent-primary"
                      >
                        {task.title}
                      </button>
                      {onStartFocus && task.status !== 'done' && (
                        <button
                          type="button"
                          onClick={() => onStartFocus(task)}
                          aria-label={`Start focus for ${task.title}`}
                          className="shrink-0 rounded p-1 text-text-secondary hover:bg-subtle hover:text-accent-primary"
                        >
                          <Play className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                      <PriorityBadge priority={task.priority} />
                      {totalSub > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                          <ListChecks className="h-3 w-3" />
                          {doneSub}/{totalSub}
                        </span>
                      )}
                      {task.actual_focus_minutes > 0 && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
                          <Clock className="h-3 w-3" />
                          {task.actual_focus_minutes}m
                        </span>
                      )}
                    </div>

                    {/* Keyboard-accessible quick-move actions */}
                    <div className="mt-2.5 flex flex-wrap gap-1 border-t border-border pt-2">
                      {otherStatuses.map((target) => (
                        <button
                          key={target.status}
                          type="button"
                          onClick={() => onMoveStatus(task, target.status)}
                          aria-label={`Move "${task.title}" to ${target.title}`}
                          className="inline-flex items-center gap-1 rounded border border-border bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-text-secondary hover:border-accent-primary hover:text-accent-primary"
                        >
                          <ArrowRight className="h-2.5 w-2.5" />
                          {target.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
