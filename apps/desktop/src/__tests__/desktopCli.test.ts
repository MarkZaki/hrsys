import { describe, expect, it } from 'vitest';
import { parseCli } from '../desktopCli';

describe('packaged recovery CLI argument parsing', () => {
  it('parses packaged Windows arguments and the reset alias', () => {
    expect(parseCli(['C:\\Program Files\\Tickin.exe', '--reset', '--user', 'hradmin', '--generate'])).toEqual({ action: 'reset', user: 'hradmin', password: undefined, generate: true, dataDir: undefined });
  });
  it('parses development arguments after Electron script arguments', () => {
    expect(parseCli(['electron', 'dist/main.cjs', '--reset-password', '--password', 'private'])).toMatchObject({ action: 'reset', password: 'private' });
  });
  it('accepts list, help and version without starting a reset flow', () => {
    expect(parseCli(['Tickin.exe', '--list-users'])?.action).toBe('list');
    expect(parseCli(['Tickin.exe', '--help'])?.action).toBe('help');
    expect(parseCli(['Tickin.exe', '--version'])?.action).toBe('version');
    expect(parseCli(['Tickin.exe'])).toBeNull();
  });
});
