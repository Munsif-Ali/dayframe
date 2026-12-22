import type { DatabaseSync } from 'node:sqlite';
import type { FastifyInstance } from 'fastify';
import { idParamSchema, parseOrThrow } from '../schemas/common.js';
import {
  createProjectSchema,
  listProjectsQuerySchema,
  updateProjectSchema
} from '../schemas/projects.js';
import {
  createProject,
  deleteProject,
  listProjects,
  updateProject
} from '../services/projects.service.js';

export function registerProjectRoutes(app: FastifyInstance, db: DatabaseSync): void {
  app.get('/api/v1/projects', async (req) => {
    const query = parseOrThrow(listProjectsQuerySchema, req.query);
    const projects = listProjects(db, query.includeArchived);
    return { projects };
  });

  app.post('/api/v1/projects', async (req, reply) => {
    const body = parseOrThrow(createProjectSchema, req.body);
    const project = createProject(db, body);
    return reply.status(201).send({ project });
  });

  app.patch('/api/v1/projects/:id', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    const body = parseOrThrow(updateProjectSchema, req.body);
    const project = updateProject(db, id, body);
    return { project };
  });

  app.delete('/api/v1/projects/:id', async (req) => {
    const { id } = parseOrThrow(idParamSchema, req.params);
    return deleteProject(db, id);
  });
}
