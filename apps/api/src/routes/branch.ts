import { FastifyInstance } from 'fastify';
import prisma from '../prisma';

export async function branchRoutes(app: FastifyInstance) {
  // List all branches
  app.get('/branches', async (req, reply) => {
    const branches = await prisma.branch.findMany();
    return branches;
  });

  // Get a single branch by ID
  app.get('/branches/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const branch = await prisma.branch.findUnique({ where: { id } });
    if (!branch) return reply.code(404).send({ error: 'Branch not found' });
    return branch;
  });

  // Create a new branch
  app.post('/branches', async (req, reply) => {
    const data = req.body as {
      name: string;
      code: string;
      timezone?: string;
      address?: string;
      latitude?: number | null;
      longitude?: number | null;
    };
    if (!validCoordinates(data.latitude, data.longitude)) {
      return reply.code(400).send({ error: 'Enter a valid latitude and longitude together.' });
    }
    const branch = await prisma.branch.create({ data });
    return reply.code(201).send(branch);
  });

  // Update a branch
  app.put('/branches/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const data = req.body as Partial<{
      name: string;
      code: string;
      timezone: string;
      address: string;
      active: boolean;
      latitude: number | null;
      longitude: number | null;
    }>;
    if (!validCoordinates(data.latitude, data.longitude)) {
      return reply.code(400).send({ error: 'Enter a valid latitude and longitude together.' });
    }
    const updated = await prisma.branch.update({ where: { id }, data });
    return updated;
  });

  // Soft‑delete (archive) a branch
  app.delete('/branches/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const archived = await prisma.branch.update({
      where: { id },
      data: { active: false },
    });
    return archived;
  });
}

function validCoordinates(latitude?: number | null, longitude?: number | null): boolean {
  if (latitude == null && longitude == null) return true;
  return latitude != null && longitude != null
    && Number.isFinite(latitude) && latitude >= -90 && latitude <= 90
    && Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
}
