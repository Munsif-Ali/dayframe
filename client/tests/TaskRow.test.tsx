import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskRow } from '../src/components/tasks/TaskRow';
import type { TaskDetail } from '../src/types/api';

function makeTask(overrides: Partial<TaskDetail> = {}): TaskDetail {
  return {
    id: 'task-1',
    project_id: null,
    title: 'Write API tests',
    description: '',
    status: 'todo',
    priority: 'high',
    due_date: '2026-12-25',
    scheduled_date: '2026-12-22',
    estimated_minutes: 60,
    actual_focus_minutes: 25,
    sort_order: 0,
    completed_at: null,
    created_at: '2026-12-22T10:00:00.000Z',
    updated_at: '2026-12-22T10:00:00.000Z',
    tags: [{ id: 'tag-1', name: 'backend', color: '#64748B', created_at: '2026-12-22T10:00:00.000Z' }],
    subtasks: [
      { id: 's1', task_id: 'task-1', title: 'S1', completed: 1, sort_order: 0, created_at: '' },
      { id: 's2', task_id: 'task-1', title: 'S2', completed: 1, sort_order: 1, created_at: '' },
      { id: 's3', task_id: 'task-1', title: 'S3', completed: 0, sort_order: 2, created_at: '' },
      { id: 's4', task_id: 'task-1', title: 'S4', completed: 0, sort_order: 3, created_at: '' },
      { id: 's5', task_id: 'task-1', title: 'S5', completed: 0, sort_order: 4, created_at: '' },
    ],
    project: { id: 'proj-1', name: 'Dayframe', color: '#4F46E5' },
    note_count: 0,
    ...overrides,
  };
}

describe('TaskRow', () => {
  it('renders priority badge, subtask count (2/5), and toggles completion', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onSelect = vi.fn();
    const task = makeTask();

    render(
      <TaskRow
        task={task}
        onToggleComplete={onToggle}
        onSelect={onSelect}
      />,
    );

    expect(screen.getByText('Write API tests')).toBeInTheDocument();
    expect(screen.getByText('High')).toBeInTheDocument();
    expect(screen.getByText('2/5')).toBeInTheDocument();

    const checkbox = screen.getByRole('checkbox', { name: /Mark "Write API tests" complete/i });
    expect(checkbox).toHaveAttribute('aria-checked', 'false');

    await user.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(task);
  });

  it('supports keyboard activation on checkbox and title button', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onSelect = vi.fn();
    const task = makeTask();

    render(
      <TaskRow
        task={task}
        onToggleComplete={onToggle}
        onSelect={onSelect}
      />,
    );

    const checkbox = screen.getByRole('checkbox');
    checkbox.focus();
    await user.keyboard('{Enter}');
    expect(onToggle).toHaveBeenCalledTimes(1);

    const titleBtn = screen.getByRole('button', { name: /Write API tests/i });
    titleBtn.focus();
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('task-1');
  });
});
