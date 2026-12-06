import Fastify from 'fastify';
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
server.addContentTypeParser('application/octet-stream', { parseAs: 'buffer' }, (_request, body, done) => done(null, body));

const start = async () => {
  try {
    if (process.env.MULTI_BRANCH_ENABLED !== 'true') await ensureDefaultBranch();
    await ensureRuleSettings();
    await ensureDeviceUserIds();
    await server.register(swagger, {
      openapi: { info: { title: 'HR System API', version: '0.1.0' } },
    });
    await server.register(ws);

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
