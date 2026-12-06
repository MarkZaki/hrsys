import { FastifyInstance } from 'fastify';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const backupDirectory = process.env.BACKUP_DIR || '/backups';

function postgresConnection() {
  const url = new URL(process.env.DATABASE_URL || '');
  return {
    env: {
      ...process.env,
      PGHOST: url.hostname,
      PGPORT: url.port || '5432',
      PGUSER: decodeURIComponent(url.username),
      PGPASSWORD: decodeURIComponent(url.password),
      PGDATABASE: decodeURIComponent(url.pathname.replace(/^\//, '')),
    },
    database: decodeURIComponent(url.pathname.replace(/^\//, '')),
  };
}

function run(command: string, args: string[], input?: Buffer): Promise<{ output: Buffer; error: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: postgresConnection().env, stdio: ['pipe', 'pipe', 'pipe'] });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => stdout.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => stderr.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => code === 0
      ? resolve({ output: Buffer.concat(stdout), error: Buffer.concat(stderr).toString('utf8') })
      : reject(new Error(Buffer.concat(stderr).toString('utf8').slice(-2000) || `${command} failed with code ${code}`)));
    if (input) child.stdin.end(input);
    else child.stdin.end();
  });
}

function isAdmin(request: any) { return request.user?.role === 'admin'; }

export async function backupRoutes(app: FastifyInstance) {
  app.get('/admin/backup', async (request, reply) => {
    if (!isAdmin(request)) return reply.code(403).send({ error: 'Administrator access required.' });
    try {
      const { output } = await run('pg_dump', ['--format=custom']);
      return reply.header('content-type', 'application/vnd.postgresql.backup').header('content-disposition', `attachment; filename="hrsys-${new Date().toISOString().replace(/[:.]/g, '-')}.dump"`).send(output);
    } catch (error) {
      request.log.error({ err: error }, 'Database backup failed');
      return reply.code(503).send({ error: 'Backup failed. Check the server log.' });
    }
  });

  app.post('/admin/backup/restore', async (request, reply) => {
    if (!isAdmin(request)) return reply.code(403).send({ error: 'Administrator access required.' });
    if (!Buffer.isBuffer(request.body) || request.body.length < 5) return reply.code(400).send({ error: 'Upload a valid PostgreSQL backup file.' });
    try {
      await run('pg_restore', ['--list'], request.body);
      await mkdir(backupDirectory, { recursive: true });
      const safetyPath = path.join(backupDirectory, `before-restore-${Date.now()}-${randomUUID()}.dump`);
      await writeFile(safetyPath, (await run('pg_dump', ['--format=custom'])).output, { mode: 0o600 });
      await run('pg_restore', ['--clean', '--if-exists', '--no-owner', '--single-transaction', '--exit-on-error', '--dbname', postgresConnection().database], request.body);
      return { restored: true, safetyBackup: path.basename(safetyPath) };
    } catch (error) {
      request.log.error({ err: error }, 'Database restore failed');
      return reply.code(400).send({ error: 'Restore failed. The pre-restore safety backup is retained when one was created.' });
    }
  });
}
