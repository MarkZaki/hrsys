import { FastifyInstance } from 'fastify';
import prisma from '../prisma';
import { ensureDefaultBranch } from '../services/default-branch';

export async function deviceRoutes(app: FastifyInstance) {
  // List devices
  app.get('/devices', async () => {
    return prisma.device.findMany({ include: { branch: true } });
  });

  // Get device by ID
  app.get('/devices/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const device = await prisma.device.findUnique({ where: { id }, include: { branch: true } });
    if (!device) return reply.code(404).send({ error: 'Device not found' });
    return device;
  });

  // Create device
  app.post('/devices', async (req, reply) => {
    const data = req.body as {
      branchId?: string;
      serialNumber: string;
      model?: string;
      firmware?: string;
      protocol?: string;
    };
    const branchId = process.env.MULTI_BRANCH_ENABLED === 'true' ? data.branchId : (await ensureDefaultBranch()).id;
    if (!branchId) return reply.code(400).send({ error: 'A branch is required.' });
    const device = await prisma.device.create({ data: { ...data, branchId } });
    return reply.code(201).send(device);
  });

  // Update device
  app.put('/devices/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const data = req.body as Partial<{
      branchId: string;
      serialNumber: string;
      model: string;
      firmware: string;
      protocol: string;
      status: string;
    }>;
    const updated = await prisma.device.update({ where: { id }, data });
    return updated;
  });

  // Soft‑delete (archive) device
  app.delete('/devices/:id', async (req, reply) => {
    const { id } = req.params as { id: string };
    const archived = await prisma.device.update({
      where: { id },
      data: { status: 'archived' },
    });
    return archived;
  });
}
