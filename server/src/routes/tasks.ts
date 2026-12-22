import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseOrThrow } from '../schemas/common.js';
import {
  createSubtaskSchema,
  createTaskSchema,
  listTasksQuerySchema,
  reorderTasksSchema,
  subtaskParamsSchema,
  taskNoteParamsSchema,
  updateSubtaskSchema,
  updateTaskSchema
} from '../schemas/tasks.js';
import {
  createSubtask,
  createTask,
  deleteSubtask,
  deleteTask,
  getTaskWithLinkedNotes,
  linkNoteToTask,
  listTasks,
  reorderTasks,
  unlinkNoteFromTask,
  updateSubtask,
  updateTask
} from '../services/tasks.service.js';

export function registerTaskRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/v1/tasks', async (req) => {
    const query = parseOrThrow(listTasksQuerySchema, req.query);
    const tasks = listTasks(db, query);
    return { tasks };
  });

  app.post('/api/v1/tasks', async (req, reply) => {
    const body = parseOrThrow(createTaskSchema, req.body);
    const task = createTask(db, body);
    return reply.status(201).send({ task });
  });

  app.post('/api/v1/tasks/reorder', async (req) => {
    const body = parseOrThrow(reorderTasksSchema, req.body);
    return reorderTasks(db, body.items);
  });

  app.get('/api/v1/tasks/:id', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const task = getTaskWithLinkedNotes(db, id);
    return { task };
  });

  app.patch('/api/v1/tasks/:id', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const body = parseOrThrow(updateTaskSchema, req.body);
    const task = updateTask(db, id, body);
    return { task };
  });

  app.delete('/api/v1/tasks/:id', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    return deleteTask(db, id);
  });

  app.post('/api/v1/tasks/:id/subtasks', async (req, reply) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const body = parseOrThrow(createSubtaskSchema, req.body);
    const subtask = createSubtask(db, id, body.title);
    return reply.status(201).send({ subtask });
  });

  app.patch('/api/v1/tasks/:id/subtasks/:subtaskId', async (req) => {
    const { id, subtaskId } = parseOrThrow(subtaskParamsSchema, req.params);
    const body = parseOrThrow(updateSubtaskSchema, req.body);
    const subtask = updateSubtask(db, id, subtaskId, body);
    return { subtask };
  });

  app.delete('/api/v1/tasks/:id/subtasks/:subtaskId', async (req) => {
    const { id, subtaskId } = parseOrThrow(subtaskParamsSchema, req.params);
    return deleteSubtask(db, id, subtaskId);
  });

  app.post('/api/v1/tasks/:id/notes/:noteId', async (req, reply) => {
    const { id, noteId } = parseOrThrow(taskNoteParamsSchema, req.params);
    const res = linkNoteToTask(db, id, noteId);
    return reply.status(201).send(res);
  });

  app.delete('/api/v1/tasks/:id/notes/:noteId', async (req) => {
    const { id, noteId } = parseOrThrow(taskNoteParamsSchema, req.params);
    return unlinkNoteFromTask(db, id, noteId);
  });
}
