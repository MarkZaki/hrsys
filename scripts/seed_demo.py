#!/usr/bin/env python3
"""Start the Docker API/database stack and add the repeatable demo records."""
from __future__ import annotations
import sys
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts import dev

def main() -> int:
    if sys.version_info < (3, 10):
        raise RuntimeError('Python 3.10 or newer is required.')
    dev.write_runtime_env()
    print('Starting database and Mailpit containers...', flush=True)
    dev.compose('up', '-d', '--wait', 'db', 'mailpit')
    print('Building/starting API (schema and initial admin are applied safely)...', flush=True)
    dev.compose('up', '-d', '--build', 'api')
    print('Adding demo branches, employees, schedules and devices...', flush=True)
    dev.compose('exec', '-T', 'api', 'npm', 'run', 'seed:demo')
    print('Demo data is ready. Start the app with: py scripts/dev.py', flush=True)
    return 0

if __name__ == '__main__':
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f'Demo seed failed: {error}', file=sys.stderr, flush=True)
        raise SystemExit(1)
