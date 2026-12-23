import Fastify from 'fastify';
import path from 'node:path';
import fs from 'node:fs/promises';
import { reportRoutes } from './routes/reports';
import swagger from '@fastify/swagger';
import ws from '@fastify/websocket';
import { iclockRoutes } from './routes/iclock';
import { branchRoutes } from './routes/branch';
import { deviceRoutes } from './routes/device';
import { employeeRoutes } from './routes/employee';
import { authRoutes } from './routes/auth';
import { userRoutes } from './routes/users';
import { dashboardRoutes } from './routes/dashboard';
import { payrollRoutes } from './routes/payroll';
import { coverageRoutes } from './routes/coverage';
import prisma from './prisma';
import { ensureDefaultBranch } from './services/default-branch';
import { backupRoutes } from './routes/backup';
import { ruleRoutes } from './routes/rules';
import { ensureRuleSettings } from './services/rules';
import { attendanceRoutes } from './routes/attendance';
import { ensureDeviceUserIds } from './services/device-identities';

const server = Fastify({ logger: true, bodyLimit: 256 * 1024 * 1024 });
server.addHook('onSend', async (_request, reply, payload) => {
  if (reply.statusCode < 400 || typeof payload !== 'string') return payload;
  try {
    const body = JSON.parse(payload);
    if (body && typeof body === 'object' && body.error && !body.code) {
      body.code = `HTTP_${reply.statusCode}`;
      return JSON.stringify(body);
    }
  } catch { /* non-JSON responses keep their original body */ }
  return payload;
});
server.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_request, body, done) => done(null, body));

const start = async () => {
  try {
    if (process.env.MULTI_BRANCH_ENABLED !== 'true') await ensureDefaultBranch();
    await ensureRuleSettings();
    await ensureDeviceUserIds();
    await server.register(swagger, {
      openapi: { info: { title: 'Tickin API', version: '0.1.0' } },
    });
    await server.register(ws);

    const webDist = process.env.WEB_DIST_DIR;
    if (webDist) {
      const root = path.resolve(webDist);
      server.addHook('onSend', async (_request, reply, payload) => {
        reply.header('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
        reply.header('X-Content-Type-Options', 'nosniff');
        reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
        return payload;
      });
      const contentTypes: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
      server.get('/*', async (request, reply) => {
        const requested = decodeURIComponent(request.url.split('?')[0].slice(1));
        const candidate = path.resolve(root, requested || 'index.html');
        const file = candidate.startsWith(root + path.sep) ? candidate : path.join(root, 'index.html');
        try {
          const content = await fs.readFile(file);
          return reply.type(contentTypes[path.extname(file)] || 'application/octet-stream').send(content);
        } catch {
          if (path.extname(requested)) return reply.code(404).send({ error: 'Not found' });
          return reply.type('text/html; charset=utf-8').send(await fs.readFile(path.join(root, 'index.html')));
        }
      });
    }

    server.get('/health', async () => ({ status: 'ok' }));

    // Register auth first so its hook protects the remaining API routes.
    await authRoutes(server);
    await server.register(userRoutes, { prefix: '/users' });
    await server.register(backupRoutes);
    await server.register(ruleRoutes);
    await server.register(attendanceRoutes);
    await server.register(reportRoutes);
    await dashboardRoutes(server);
    await payrollRoutes(server);
    await coverageRoutes(server);
    await iclockRoutes(server);
    await branchRoutes(server);
    await deviceRoutes(server);
    await employeeRoutes(server);

    const port = Number(process.env.PORT || 3000);
    await server.listen({ port, host: process.env.HOST || '127.0.0.1' });
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
