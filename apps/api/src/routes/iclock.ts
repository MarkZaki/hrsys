import { FastifyInstance } from 'fastify';

export async function iclockRoutes(app: FastifyInstance) {
  // Handshake – placeholder returns simple OK
  app.get('/iclock/cdata', async (req, reply) => {
    // In a real implementation you would read query params like SN, options, etc.
    return 'OK';
  });

  // ATTLOG upload – expect plain text body with tab‑separated punch lines
  app.post('/iclock/cdata', async (req, reply) => {
    const payload = req.body as string;
    // Simple stub: count lines and acknowledge
    const lines = payload.trim().split('\n').filter(l => l.length > 0);
    return `OK: ${lines.length}`;
  });

  // Additional endpoints can be added later (heartbeat, command, etc.)
}
