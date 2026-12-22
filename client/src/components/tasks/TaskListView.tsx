import type { TaskDetail } from '../../types/api';
import { TaskRow } from './TaskRow';

export function TaskListView({
  tasks,
  onToggleComplete,
  onSelect,
  onStartFocus,
  today,
}: {
  tasks: TaskDetail[];
  onToggleComplete: (task: TaskDetail) => void;
  onSelect: (taskId: string) => void;
  onStartFocus?: (task: TaskDetail) => void;
  today?: string;
}) {
  return (
    <div className="space-y-2">
      {tasks.map((task) => (
        <TaskRow
          key={task.id}
          task={task}
          onToggleComplete={onToggleComplete}
          onSelect={onSelect}
          onStartFocus={onStartFocus}
          isOverdue={Boolean(today && task.due_date && task.due_date < today && task.status !== 'done')}
        />
      ))}
    </div>
  );
}
