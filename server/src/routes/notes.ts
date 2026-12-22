import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseOrThrow } from '../schemas/common.js';
import {
  createNoteSchema,
  listNotesQuerySchema,
  updateNoteSchema
} from '../schemas/notes.js';
import {
  createNote,
  deleteNote,
  getNoteDetailById,
  listNotes,
  updateNote
} from '../services/notes.service.js';

export function registerNoteRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/v1/notes', async (req) => {
    const query = parseOrThrow(listNotesQuerySchema, req.query);
    const notes = listNotes(db, query);
    return { notes };
  });

  app.post('/api/v1/notes', async (req, reply) => {
    const body = parseOrThrow(createNoteSchema, req.body);
    const note = createNote(db, body);
    return reply.status(201).send({ note });
  });

  app.get('/api/v1/notes/:id', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const note = getNoteDetailById(db, id);
    return { note };
  });

  app.patch('/api/v1/notes/:id', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const body = parseOrThrow(updateNoteSchema, req.body);
    const note = updateNote(db, id, body);
    return { note };
  });

  app.delete('/api/v1/notes/:id', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    return deleteNote(db, id);
  });
}
