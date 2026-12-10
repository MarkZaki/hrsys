#!/usr/bin/env python3
"""Start the full offline-capable HR System stack with Docker Compose."""
from __future__ import annotations

import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import quote, unquote, urlsplit, urlunsplit
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
COMPOSE = ROOT / "deploy" / "docker-compose.yml"
RUNTIME_ENV = ROOT / ".dev" / "runtime.env"


def read_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            key, value = line.split("=", 1)
            value = value.strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
                value = value[1:-1]
            values[key.strip()] = value
    return values


def write_runtime_env() -> dict[str, str]:
    # Keep generated credentials stable across helper scripts. PostgreSQL stores
    # its initial password in the named volume and ignores later env changes.
    values = read_env(RUNTIME_ENV)
    values.update(read_env(ROOT / ".env"))
    known = set(values) | {
        "POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_DB", "JWT_SECRET", "SEED_ADMIN_USERNAME",
        "SEED_ADMIN_PASSWORD", "WEB_HOST_PORT", "API_HOST_PORT", "MULTI_BRANCH_ENABLED",
        "VITE_MULTI_BRANCH_ENABLED", "SIMULATOR_ENABLED", "VITE_SIMULATOR_ENABLED", "SIMULATOR_TCP_HOST_PORT", "SIMULATOR_CONTROL_HOST_PORT", "SIMULATOR_SERIAL", "SIMULATOR_CORS_ORIGIN", "BACKUP_INTERVAL_SECONDS", "BACKUP_RETENTION_DAYS", "APP_BASE_URL", "HOST_LAN_URL", "SMTP_FROM",
    }
    values.update({key: value for key, value in os.environ.items() if key in known and re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", key)})
    db_url = values.get("DATABASE_URL", "")
    if db_url:
        parsed = urlsplit(db_url)
        values.setdefault("POSTGRES_USER", unquote(parsed.username or "hrsys"))
        values.setdefault("POSTGRES_PASSWORD", unquote(parsed.password or ""))
        values.setdefault("POSTGRES_DB", (parsed.path or "/hrsys").lstrip("/") or "hrsys")
    values.setdefault("POSTGRES_USER", "hrsys")
    values.setdefault("POSTGRES_DB", "hrsys")
    if not values.get("POSTGRES_PASSWORD"):
        values["POSTGRES_PASSWORD"] = secrets.token_urlsafe(32)
    if not values.get("JWT_SECRET") or len(values["JWT_SECRET"]) < 32:
        values["JWT_SECRET"] = secrets.token_urlsafe(48)
    db_user = quote(values["POSTGRES_USER"], safe="")
    db_pass = quote(values["POSTGRES_PASSWORD"], safe="")
    db_name = quote(values["POSTGRES_DB"], safe="")
    db_query = urlsplit(db_url).query if db_url else "schema=public"
    values["DATABASE_URL"] = urlunsplit(("postgresql", f"{db_user}:{db_pass}@db:5432", f"/{db_name}", db_query or "schema=public", ""))
    values.setdefault("SEED_ADMIN_USERNAME", "hradmin")
    values.setdefault("SEED_ADMIN_PASSWORD", secrets.token_urlsafe(24))
    values.setdefault("WEB_HOST_PORT", "5173")
    values.setdefault("API_HOST_PORT", "3000")
    values.setdefault("MULTI_BRANCH_ENABLED", "false")
    values.setdefault("VITE_MULTI_BRANCH_ENABLED", values["MULTI_BRANCH_ENABLED"])
    values.setdefault("SIMULATOR_ENABLED", "false")
    values.setdefault("VITE_SIMULATOR_ENABLED", "false")
    values.setdefault("SIMULATOR_TCP_HOST_PORT", "4371")
    values.setdefault("SIMULATOR_CONTROL_HOST_PORT", "8787")
    values.setdefault("SIMULATOR_SERIAL", "SIM-MEETING2-PULL")
    values.setdefault("SIMULATOR_CORS_ORIGIN", f"http://localhost:{values['WEB_HOST_PORT']}")
    values["HOST_LAN_URL"] = values.get("HOST_LAN_URL") or f"http://{local_ip()}:{values['WEB_HOST_PORT']}"
    values.setdefault("BACKUP_INTERVAL_SECONDS", "86400")
    values.setdefault("BACKUP_RETENTION_DAYS", "14")
    app_url = values.get("APP_BASE_URL", "")
    app_host = urlsplit(app_url).hostname if app_url else None
    if not app_url or app_host in {"localhost", "127.0.0.1", "0.0.0.0"}:
        values["APP_BASE_URL"] = f"http://{local_ip()}:{values['WEB_HOST_PORT']}"
    else:
        values["APP_BASE_URL"] = app_url
    values.setdefault("SMTP_FROM", "HR System <no-reply@example.com>")
    RUNTIME_ENV.parent.mkdir(parents=True, exist_ok=True)
    RUNTIME_ENV.write_text("".join(f"{key}={value}\n" for key, value in values.items()), encoding="utf-8")
    try:
        RUNTIME_ENV.chmod(0o600)
    except OSError:
        pass
    return values


def compose(*args: str, check: bool = True, capture: bool = False) -> subprocess.CompletedProcess[str]:
    docker = shutil.which("docker")
    if not docker:
        raise RuntimeError("Docker Desktop with Docker Compose is required. Install and start Docker Desktop, then retry.")
    command = [docker, "compose", "--env-file", str(RUNTIME_ENV), "-f", str(COMPOSE), *args]
    return subprocess.run(command, cwd=ROOT, text=True, check=check, capture_output=capture)


def local_ip() -> str:
    try:
        probe = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        try:
            probe.connect(("192.0.2.1", 80))  # UDP connect chooses the LAN route without sending packets.
            address = probe.getsockname()[0]
            if not address.startswith(("127.", "169.254.")):
                return address
        finally:
            probe.close()
    except OSError:
        pass
    candidates: set[str] = set()
    try:
        candidates.update(item[4][0] for item in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET))
    except OSError:
        pass
    candidates.discard("127.0.0.1")
    candidates = {address for address in candidates if not address.startswith("169.254.")}
    return sorted(candidates)[0] if candidates else "<host-LAN-IP>"


def wait_url(url: str, timeout: int = 180) -> bool:
    until = time.monotonic() + timeout
    while time.monotonic() < until:
        try:
            with urlopen(url, timeout=3) as response:
                if response.status == 200:
                    return True
        except (OSError, URLError):
            pass
        time.sleep(2)
    return False


def save_new_admin_credentials(env: dict[str, str], already_exists: bool) -> None:
    if already_exists:
        return
    # The API startup seeds before becoming healthy; retain the generated initial login locally.
    credentials = ROOT / ".dev" / "admin-credentials.txt"
    credentials.write_text(f"username={env['SEED_ADMIN_USERNAME']}\npassword={env['SEED_ADMIN_PASSWORD']}\n", encoding="utf-8")
    try:
        credentials.chmod(0o600)
    except OSError:
        pass


def main() -> int:
    if sys.version_info < (3, 10):
        raise RuntimeError("Python 3.10 or newer is required.")
    env = write_runtime_env()
    # Check for an existing user before API startup seeds; this lets us only save a
    # generated credential file when the password is actually the new account password.
    compose("up", "-d", "--wait", "db", "mailpit")
    username_sql = env["SEED_ADMIN_USERNAME"].replace("'", "''")
    existing = compose(
        "exec", "-T", "db", "psql", "-U", env["POSTGRES_USER"], "-d", env["POSTGRES_DB"],
        "-tAc", f'SELECT 1 FROM "User" WHERE username = \'{username_sql}\' LIMIT 1',
        check=False, capture=True,
    )
    admin_exists = existing.returncode == 0 and existing.stdout.strip() == "1"
    print("Building and starting the complete HR System Docker stack...", flush=True)
    compose("up", "-d", "--build")
    web_port, api_port = env["WEB_HOST_PORT"], env["API_HOST_PORT"]
    web = f"http://localhost:{web_port}/"
    api_health = f"http://localhost:{api_port}/health"
    if not wait_url(api_health):
        compose("logs", "--tail", "100", "api", check=False)
        raise RuntimeError("API health check failed; see the api container logs above.")
    if not wait_url(web):
        compose("logs", "--tail", "100", "web", check=False)
        raise RuntimeError("Frontend health check failed; see the web container logs above.")
    save_new_admin_credentials(env, admin_exists)
    host = local_ip()
    print("\nHR System is ready; the app bundles local assets and requires no internet services at runtime.", flush=True)
    print(f"Frontend (host): http://localhost:{web_port}/", flush=True)
    print(f"Frontend (LAN):  http://{host}:{web_port}/", flush=True)
    print(f"Backend:         http://{host}:{api_port}/", flush=True)
    print(f"Health:          http://{host}:{api_port}/health", flush=True)
    print(f"Mailpit:         http://localhost:{env.get('MAILPIT_WEB_HOST_PORT', '8025')}/", flush=True)
    print(f"Admin credentials, if newly seeded: {ROOT / '.dev' / 'admin-credentials.txt'}", flush=True)
    print("For LAN clients, allow inbound TCP on the web and API ports in Windows Defender Firewall.", flush=True)
    print("\nContainer logs follow. Press Ctrl+C to stop containers; named database data and backups are preserved.\n", flush=True)
    try:
        compose("logs", "-f", "--tail", "50", "api", "web", "db", "backup", check=False)
    except KeyboardInterrupt:
        pass
    finally:
        compose("stop", check=False)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        raise SystemExit(0)
    except Exception as error:
        print(f"Dev startup failed: {error}", file=sys.stderr, flush=True)
        raise SystemExit(1)
