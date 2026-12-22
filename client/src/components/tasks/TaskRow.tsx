import { Calendar, Check, Clock, ListChecks, Play } from 'lucide-react';
import type { TaskDetail } from '../../types/api';
import { PriorityBadge } from '../common/PriorityBadge';
import { TagChip } from '../common/TagChip';

export function TaskRow({
  task,
  onToggleComplete,
  onSelect,
  onStartFocus,
  isOverdue = false,
}: {
  task: TaskDetail;
  onToggleComplete: (task: TaskDetail) => void;
  onSelect: (taskId: string) => void;
  onStartFocus?: (task: TaskDetail) => void;
  isOverdue?: boolean;
}) {
  const isDone = task.status === 'done';
  const totalSubtasks = task.subtasks?.length ?? 0;
  const completedSubtasks = task.subtasks?.filter((s) => Boolean(s.completed)).length ?? 0;

  return (
    <div
      className={`group flex items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-2.5 transition-colors hover:bg-subtle/60 ${
        isDone ? 'opacity-70' : ''
      }`}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={isDone}
        aria-label={isDone ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
        onClick={() => onToggleComplete(task)}
        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
          isDone
            ? 'border-accent-success bg-accent-success text-white'
            : 'border-border bg-canvas hover:border-accent-primary'
        }`}
      >
        {isDone && <Check className="h-3.5 w-3.5" />}
      </button>

      <button
        type="button"
        onClick={() => onSelect(task.id)}
        className="flex min-w-0 flex-1 flex-col items-start text-left"
      >
        <div className="flex w-full items-center gap-2">
          <span
            className={`truncate text-sm font-medium ${
              isDone ? 'line-through text-text-secondary' : 'text-text-primary'
            }`}
          >
            {task.title}
          </span>
          {task.status === 'in_progress' && (
            <span className="shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-accent-primary dark:bg-indigo-950/50">
              In Progress
            </span>
          )}
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
          <PriorityBadge priority={task.priority} />

          {task.project && (
            <span className="inline-flex items-center gap-1 text-xs text-text-secondary">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: task.project.color }}
              />
              {task.project.name}
            </span>
          )}

          {totalSubtasks > 0 && (
            <span
              className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums"
              aria-label={`Subtasks ${completedSubtasks} of ${totalSubtasks}`}
            >
              <ListChecks className="h-3.5 w-3.5" />
              {completedSubtasks}/{totalSubtasks}
            </span>
          )}

          {task.due_date && (
            <span
              className={`inline-flex items-center gap-1 font-mono text-[11px] tabular-nums ${
                isOverdue && !isDone ? 'font-medium text-accent-danger' : ''
              }`}
            >
              <Calendar className="h-3 w-3" />
              {task.due_date}
            </span>
          )}

          {(task.actual_focus_minutes > 0 || task.estimated_minutes) && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums">
              <Clock className="h-3 w-3" />
              {task.actual_focus_minutes}m
              {task.estimated_minutes ? ` / ${task.estimated_minutes}m` : ''}
            </span>
          )}

          {task.tags?.slice(0, 3).map((tag) => (
            <TagChip key={tag.id} name={tag.name} />
          ))}
        </div>
      </button>

      {onStartFocus && !isDone && (
        <button
          type="button"
          onClick={() => onStartFocus(task)}
          aria-label={`Start focus timer for "${task.title}"`}
          title="Start 25m focus session"
          className="shrink-0 rounded-lg border border-border bg-canvas p-1.5 text-text-secondary opacity-90 hover:border-accent-primary hover:text-accent-primary group-hover:opacity-100"
        >
          <Play className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
