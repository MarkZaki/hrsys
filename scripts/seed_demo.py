#!/usr/bin/env python3
"""Prepare the local database and add repeatable demo branches/employees."""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from scripts import dev


def main() -> int:
    if sys.version_info < (3, 10):
        raise RuntimeError("Python 3.10 or newer is required.")

    env = dev.read_env_file()
    env.update(os.environ)
    dev.configure_database(env)

    print("Starting the PostgreSQL container...", flush=True)
    dev.compose("up", "-d", "db")
    port = int(env.get("POSTGRES_HOST_PORT", "5432"))
    deadline = time.monotonic() + 120
    while not dev.port_ready(port):
        if time.monotonic() >= deadline:
            dev.compose("logs", "--tail", "60", "db", check=False)
            raise RuntimeError("PostgreSQL did not start within two minutes.")
        time.sleep(1)

    dev.install_packages_if_needed(env)
    dev.prepare_database(env)
    dev.run_npm(dev.API_DIR, "run", "seed:demo", env=env)
    print("Demo data is ready. Start the app with: py scripts/dev.py", flush=True)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"Demo seed failed: {error}", file=sys.stderr, flush=True)
        raise SystemExit(1)
