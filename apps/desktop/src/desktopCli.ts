import path from 'node:path';

export type CliCommand = { action: 'reset' | 'list' | 'help' | 'version'; user?: string; password?: string; generate?: boolean; dataDir?: string };

/** Parse Electron's argv in both development and packaged mode. Electron itself is argv[0]. */
export function parseCli(argv: string[]): CliCommand | null {
  const args = argv.slice(1);
  if (!args.some((value) => ['--reset', '--reset-password', '--list-users', '--help', '-h', '--version'].includes(value))) return null;
  const valueAfter = (name: string) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  const dataDir = valueAfter('--data-dir');
  const action: CliCommand['action'] = args.includes('--list-users') ? 'list' : args.includes('--help') || args.includes('-h') ? 'help' : args.includes('--version') ? 'version' : 'reset';
  return { action, user: valueAfter('--user'), password: valueAfter('--password'), generate: args.includes('--generate'), dataDir: dataDir ? path.resolve(dataDir) : undefined };
}
