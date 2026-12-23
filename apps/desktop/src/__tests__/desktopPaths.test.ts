import { describe, expect, it } from 'vitest';
import { packagedApiHost, resolveDataRoot, dataFolders } from '../desktopPaths';

describe('desktop data paths', () => {
  it('binds the packaged API only to loopback to avoid LAN exposure and firewall prompts', () => {
    expect(packagedApiHost).toBe('127.0.0.1');
  });
  it('uses an explicit data directory override on every platform', () => {
    expect(resolveDataRoot('win32', 'C:/Users/owner/AppData/Roaming', 'C:/Users/owner', { TICKIN_DATA_DIR: 'D:/TickinData' })).toBe('D:\\TickinData');
  });
  it('uses per-user Windows and macOS application support paths', () => {
    expect(resolveDataRoot('win32', 'C:/Users/owner/AppData/Roaming', 'C:/Users/owner', {})).toBe('C:\\Users\\owner\\AppData\\Roaming\\Tickin');
    expect(resolveDataRoot('darwin', '/Users/owner/Library/Application Support', '/Users/owner', {})).toBe('/Users/owner/Library/Application Support/Tickin');
  });
  it('follows XDG on Linux and defines the required data subfolders', () => {
    expect(resolveDataRoot('linux', '/unused', '/home/owner', {})).toBe('/home/owner/.local/share/tickin');
    expect(resolveDataRoot('linux', '/unused', '/home/owner', { XDG_DATA_HOME: '/mnt/data' })).toBe('/mnt/data/tickin');
    expect(dataFolders).toEqual(['db', 'backups', 'logs', 'config', 'exports', 'attachments']);
  });
});
