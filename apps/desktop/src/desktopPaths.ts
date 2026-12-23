import path from 'node:path';

export function resolveDataRoot(platform: string, appData: string, home: string, env: NodeJS.ProcessEnv) {
  const platformPath = platform === 'win32' ? path.win32 : path.posix;
  if (env.TICKIN_DATA_DIR) return platformPath.resolve(env.TICKIN_DATA_DIR);
  if (platform === 'win32') return platformPath.join(appData, 'Tickin');
  if (platform === 'darwin') return platformPath.join(appData, 'Tickin');
  return platformPath.join(env.XDG_DATA_HOME || platformPath.join(home, '.local', 'share'), 'tickin');
}

export const dataFolders = ['db', 'backups', 'logs', 'config', 'exports', 'attachments'] as const;
export const packagedApiHost = '127.0.0.1';
