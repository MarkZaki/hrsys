#!/usr/bin/env python3
"""Run API and web locally; use Docker only for PostgreSQL and Mailpit."""

from __future__ import annotations

import os
import secrets
import shutil
import socket
import subprocess
import sys
import threading
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parents[1]
API_DIR = ROOT / "apps" / "api"
WEB_DIR = ROOT / "apps" / "desktop"
COMPOSE_FILE = ROOT / "deploy" / "docker-compose.yml"
API_URL = "http://127.0.0.1:3000"
WEB_URL = "http://127.0.0.1:5173/"
MAILPIT_URL = "http://127.0.0.1:8025/"
children: list[subprocess.Popen[str]] = []
infra_started = False
vite_cache_dir: Path | None = None


def read_env_file() -> dict[str, str]:
    """Read simple KEY=value entries without requiring python-dotenv."""
    result: dict[str, str] = {}
    env_file = ROOT / ".env"
    if not env_file.exists():
        return result
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "\"'":
            value = value[1:-1]
        result[key.strip()] = value
    return result


def compose(*args: str, check: bool = True) -> subprocess.CompletedProcess[str]:
    docker = shutil.which("docker")
    if not docker:
        raise RuntimeError("Docker Desktop with Docker Compose is required for PostgreSQL and Mailpit.")
    return subprocess.run(
        [docker, "compose", "-f", str(COMPOSE_FILE), *args],
        cwd=ROOT,
        text=True,
        check=check,
    )


def npm_command(*args: str) -> list[str] | str:
    npm = shutil.which("npm")
    if not npm:
        raise RuntimeError("Node.js and npm are required to run the API and web app on this machine.")
    if os.name == "nt":
        node = shutil.which("node")
        cli = Path(npm).parent / "node_modules" / "npm" / "bin" / "npm-cli.js"
        if node and cli.exists():
            return [node, str(cli), *args]
        return f'"{npm}" {subprocess.list2cmdline(list(args))}'
    return [npm, *args]


def run_npm(directory: Path, *args: str, env: dict[str, str] | None = None) -> str:
    command = npm_command(*args)
    result = subprocess.run(
        command, cwd=directory, env=env, text=True, encoding="utf-8", errors="replace",
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
    )
    if result.stdout:
        print(result.stdout, end="", flush=True)
    if result.returncode:
        raise RuntimeError(f"npm {' '.join(args)} failed in {directory} (exit {result.returncode}).")
    return result.stdout


def port_ready(port: int) -> bool:
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=1):
            return True
    except OSError:
        return False


def wait_for_url(url: str, marker: str | None = None, timeout: int = 120) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        try:
            with urlopen(url, timeout=2) as response:
                body = response.read().decode("utf-8", errors="replace")
                if response.status == 200 and (marker is None or marker in body):
                    return True
        except (OSError, URLError):
            pass
        if any(child.poll() is not None for child in children):
            return False
        time.sleep(1)
    return False


def start_process(label: str, directory: Path, env: dict[str, str], *npm_args: str) -> None:
    command = npm_command(*npm_args)
    options: dict[str, object] = {
        "cwd": directory,
        "env": env,
        "stdout": subprocess.PIPE,
        "stderr": subprocess.STDOUT,
        "text": True,
        "encoding": "utf-8",
        "errors": "replace",
        "bufsize": 1,
    }
    if os.name == "nt":
        options["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP
    process = subprocess.Popen(command, **options)  # type: ignore[arg-type]
    children.append(process)

    def relay() -> None:
        assert process.stdout is not None
        for line in process.stdout:
            output = f"[{label}] {line}"
            # Windows consoles may use cp1252, which cannot encode Vite's
            # Unicode startup symbols. Replace unsupported glyphs so the
            # relay thread keeps draining the child process pipe.
            encoding = sys.stdout.encoding or "utf-8"
            output = output.encode(encoding, errors="replace").decode(encoding)
            print(output, end="", flush=True)

    threading.Thread(target=relay, daemon=True).start()


def stop_processes() -> None:
    for child in children:
        if child.poll() is None:
            if os.name == "nt":
                subprocess.run(["taskkill", "/PID", str(child.pid), "/T", "/F"], capture_output=True)
            else:
                child.terminate()
    for child in children:
        try:
            child.wait(timeout=5)
        except subprocess.TimeoutExpired:
            child.kill()


def remove_vite_cache() -> None:
    if vite_cache_dir is None:
        return
    dev_dir = (ROOT / ".dev").resolve()
    target = vite_cache_dir.resolve()
    if target.parent == dev_dir and target.name.startswith("vite-cache-"):
        shutil.rmtree(target, ignore_errors=True)


def configure_database(env: dict[str, str]) -> None:
    username = env.get("POSTGRES_USER", "hrsys")
    password = env.get("POSTGRES_PASSWORD", "secret")
    database = env.get("POSTGRES_DB", "hrsys")
    host_port = env.get("POSTGRES_HOST_PORT", "5432")
    env["DATABASE_URL"] = (
        f"postgresql://{username}:{password}@127.0.0.1:{host_port}/{database}?schema=public"
    )
    if len(env.get("JWT_SECRET", "")) < 32:
        env["JWT_SECRET"] = "local-compose-secret-only-for-development-hrsys"
    env.setdefault("PORT", "3000")
    env.setdefault("HOST", "127.0.0.1")
    env.setdefault("NODE_ENV", "development")
    env.setdefault("APP_BASE_URL", WEB_URL.rstrip("/"))
    env.setdefault("SEED_ADMIN_USERNAME", "hradmin")
    env["SMTP_HOST"] = "127.0.0.1"
    env["SMTP_PORT"] = env.get("MAILPIT_SMTP_HOST_PORT", "1025")
    env["SMTP_SECURE"] = "false"
    env.setdefault("SMTP_FROM", "HR System <no-reply@example.com>")


def prepare_database(env: dict[str, str]) -> None:
    generated_client = API_DIR / "src" / "generated-next" / "index.js"
    schema = API_DIR / "prisma" / "schema.prisma"
    if not generated_client.exists() or schema.stat().st_mtime > generated_client.stat().st_mtime:
        print("Generating the Prisma client...", flush=True)
        run_npm(API_DIR, "run", "prisma", env=env)
    else:
        print("Prisma client is current; skipping regeneration.", flush=True)
    print("Syncing the development database schema...", flush=True)
    run_npm(API_DIR, "run", "migrate", "--", "--accept-data-loss", env=env)

    check = run_npm(API_DIR, "run", "seed", "--", "--check", env=env)
    if '"exists":true' in check:
        print(f"Initial admin account already exists: {env['SEED_ADMIN_USERNAME']}", flush=True)
        return

    generated_password = not env.get("SEED_ADMIN_PASSWORD")
    if generated_password:
        env["SEED_ADMIN_PASSWORD"] = secrets.token_urlsafe(24)
    run_npm(API_DIR, "run", "seed", env=env)
    credentials_file = ROOT / ".dev" / "admin-credentials.txt"
    credentials_file.parent.mkdir(parents=True, exist_ok=True)
    credentials_file.write_text(
        f"username={env['SEED_ADMIN_USERNAME']}\npassword={env['SEED_ADMIN_PASSWORD']}\n",
        encoding="utf-8",
    )
    try:
        credentials_file.chmod(0o600)
    except OSError:
        pass
    print(f"Initial admin credentials saved to {credentials_file}", flush=True)


def install_packages_if_needed(env: dict[str, str]) -> None:
    requirements = (
        (
            API_DIR,
            API_DIR / "node_modules" / ".bin" / ("tsx.cmd" if os.name == "nt" else "tsx"),
            (),
        ),
        (
            WEB_DIR,
            WEB_DIR / "node_modules" / ".bin" / ("vite.cmd" if os.name == "nt" else "vite"),
            (
                WEB_DIR / "node_modules" / "react-leaflet" / "package.json",
                WEB_DIR / "node_modules" / "leaflet" / "package.json",
                WEB_DIR / "node_modules" / "@types" / "leaflet" / "package.json",
            ),
        ),
    )
    for directory, executable, dependency_markers in requirements:
        if executable.exists() and all(marker.exists() for marker in dependency_markers):
            continue
        print(f"Installing packages for {directory.relative_to(ROOT)}...", flush=True)
        package_env = env.copy()
        package_env["ELECTRON_SKIP_BINARY_DOWNLOAD"] = "1"
        run_npm(directory, "ci", "--no-audit", "--no-fund", env=package_env)


def main() -> int:
    global infra_started, vite_cache_dir
    if sys.version_info < (3, 10):
        raise RuntimeError("Python 3.10 or newer is required.")
    env = read_env_file()
    env.update(os.environ)
    configure_database(env)

    occupied_ports = [port for port in (3000, 5173) if port_ready(port)]
    if occupied_ports:
        if len(occupied_ports) == 2 and wait_for_url(f"{API_URL}/health", '"status":"ok"', timeout=3) and wait_for_url(
            WEB_URL, "<title>HR System</title>", timeout=3
        ):
            print("HR System is already running.", flush=True)
            print(f"Frontend: {WEB_URL}", flush=True)
            print(f"Backend:  {API_URL}", flush=True)
            print(f"Health:   {API_URL}/health", flush=True)
            print(f"Mailpit:  {MAILPIT_URL}", flush=True)
            print("Use the terminal that started it to stop the running development servers.", flush=True)
            return 0
        ports = ", ".join(str(port) for port in occupied_ports)
        raise RuntimeError(
            f"Development port(s) {ports} are already in use. Stop the existing API/web app "
            "before starting another copy of this launcher."
        )
    vite_cache_dir = ROOT / ".dev" / f"vite-cache-{os.getpid()}"
    env["VITE_CACHE_DIR"] = str(vite_cache_dir)

    print("Starting PostgreSQL and Mailpit containers...", flush=True)
    compose("up", "-d", "db", "mailpit")
    infra_started = True
    deadline = time.monotonic() + 120
    while not port_ready(int(env.get("POSTGRES_HOST_PORT", "5432"))) or not port_ready(
        int(env.get("MAILPIT_SMTP_HOST_PORT", "1025"))
    ):
        if time.monotonic() > deadline:
            compose("logs", "--tail", "60", "db", "mailpit", check=False)
            raise RuntimeError("PostgreSQL and Mailpit did not start within two minutes.")
        time.sleep(1)

    install_packages_if_needed(env)
    prepare_database(env)
    print("Starting API and web development servers on this machine...", flush=True)
    start_process("api", API_DIR, env, "run", "dev")
    start_process("web", WEB_DIR, env, "run", "dev:web")

    if not wait_for_url(f"{API_URL}/health", '"status":"ok"'):
        raise RuntimeError("The API did not become healthy. See the [api] output above.")
    if not wait_for_url(WEB_URL, "<title>HR System</title>"):
        raise RuntimeError("The web app did not become ready. See the [web] output above.")
    if not wait_for_url(MAILPIT_URL):
        raise RuntimeError("Mailpit did not become available.")

    print("\nHR System is ready", flush=True)
    print(f"Frontend: {WEB_URL}", flush=True)
    print(f"Backend:  {API_URL}", flush=True)
    print(f"Health:   {API_URL}/health", flush=True)
    print(f"Mailpit:  {MAILPIT_URL}", flush=True)
    print(f"Admin credentials (when newly seeded): {ROOT / '.dev' / 'admin-credentials.txt'}", flush=True)
    print("Press Ctrl+C to stop the app and its database/mail containers. Data remains in the pgdata volume.", flush=True)

    while all(child.poll() is None for child in children):
        time.sleep(1)
    return 1


if __name__ == "__main__":
    try:
        exit_code = main()
    except KeyboardInterrupt:
        exit_code = 0
    except Exception as error:
        print(f"Dev startup failed: {error}", file=sys.stderr, flush=True)
        exit_code = 1
    finally:
        stop_processes()
        remove_vite_cache()
        if infra_started:
            compose("down", check=False)
    raise SystemExit(exit_code)
