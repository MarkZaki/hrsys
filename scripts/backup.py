#!/usr/bin/env python3
"""Create or restore a custom-format PostgreSQL backup using the Compose database service."""
from __future__ import annotations
import argparse
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
ENV_FILE = ROOT / ".dev" / "runtime.env"
COMPOSE = ROOT / "deploy" / "docker-compose.yml"

def command(*args: str, capture: bool = False, check: bool = True, stdin=None, stdout=None):
    docker = __import__('shutil').which('docker')
    if not docker:
        raise RuntimeError('Docker Desktop is required.')
    return subprocess.run([docker, 'compose', '--env-file', str(ENV_FILE), '-f', str(COMPOSE), *args], cwd=ROOT, check=check, capture_output=capture, stdin=stdin, stdout=stdout)

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest='action', required=True)
    sub.add_parser('backup')
    restore = sub.add_parser('restore')
    restore.add_argument('file', type=Path)
    restore.add_argument('--yes', action='store_true', help='Skip the destructive-operation confirmation.')
    args = parser.parse_args()
    if not ENV_FILE.exists():
        from dev import write_runtime_env
        write_runtime_env()
    if args.action == 'backup':
        path = ROOT / '.dev' / 'backups' / f"hrsys-manual-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}.dump"
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open('wb') as output:
            command('exec', '-T', 'db', 'sh', '-c', 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom', stdout=output)
        print(f'Backup written: {path}')
        return 0
    file = args.file.resolve()
    if not file.is_file():
        raise RuntimeError(f'Backup file not found: {file}')
    print('Restore replaces the current database contents. A safety backup will be created first.')
    if not args.yes and input(f'Restore {file.name}? Type RESTORE to continue: ').strip() != 'RESTORE':
        print('Restore cancelled.')
        return 1
    # Create rollback backup, then replace from the selected dump.
    backup_path = ROOT / '.dev' / 'backups' / f"before-restore-{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}.dump"
    backup_path.parent.mkdir(parents=True, exist_ok=True)
    with backup_path.open('wb') as output:
        command('exec', '-T', 'db', 'sh', '-c', 'PGPASSWORD="$POSTGRES_PASSWORD" pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --format=custom', stdout=output)
    with file.open('rb') as source:
        command('exec', '-T', 'db', 'sh', '-c', 'PGPASSWORD="$POSTGRES_PASSWORD" pg_restore --clean --if-exists --no-owner --single-transaction --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB"', stdin=source)
    print(f'Restored {file.name}. Pre-restore backup: {backup_path}')
    return 0

if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except (OSError, RuntimeError, subprocess.CalledProcessError) as error:
        print(f'Backup operation failed: {error}', file=sys.stderr)
        raise SystemExit(1)
