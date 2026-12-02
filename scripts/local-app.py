"""Operate the local Foundation Compose project and its PostgreSQL backups."""

import argparse
import fcntl
import json
import os
import re
import secrets
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path

PROJECT = "verix-foundation"
PORT = 8080
CONFIG = Path(".env.foundation")
SERVICES = ("gateway", "beat", "worker", "backend")
TIMEOUT = "180"
CONFIG_KEYS = (
    "POSTGRES_DB",
    "POSTGRES_USER",
    "POSTGRES_PASSWORD",
    "REDIS_PASSWORD",
    "RABBITMQ_DEFAULT_USER",
    "RABBITMQ_DEFAULT_PASS",
    "VERIX_AUTH_SIGNING_KEY",
    "VERIX_WORKER_CONCURRENCY",
)
TOOLS_ENV = {
    key: value
    for key, value in os.environ.items()
    if not key.startswith(("COMPOSE_", "VERIX_", "POSTGRES_", "REDIS_", "RABBITMQ_"))
}


def command(args, **kwargs):
    return subprocess.run(args, check=True, env=TOOLS_ENV, **kwargs)


def private_write(path, content):
    with os.fdopen(
        os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb"
    ) as file:
        file.write(content)


def ensure_config():
    if CONFIG.is_symlink() or (CONFIG.exists() and not CONFIG.is_file()):
        raise ValueError("Expected a regular .env.foundation file.")
    if not CONFIG.exists():
        if volume_exists():
            raise ValueError(
                "Existing platform volumes require the original .env.foundation configuration."
            )
        values = {
            key: (
                secrets.token_hex(32)
                if "PASSWORD" in key or key.endswith(("_PASS", "_KEY"))
                else "verix"
            )
            for key in CONFIG_KEYS
            if key != "VERIX_WORKER_CONCURRENCY"
        }
        private_write(
            CONFIG, "".join(f"{key}={val}\n" for key, val in values.items()).encode()
        )
        print("Created private .env.foundation.")
    if CONFIG.stat().st_mode & 0o077:
        raise ValueError("Run chmod 600 .env.foundation before continuing.")


def compose(*args, **kwargs):
    env = {
        **TOOLS_ENV,
        "COMPOSE_PROJECT_NAME": PROJECT,
        "VERIX_GATEWAY_PORT": str(PORT),
        "VERIX_AUTH_ORIGIN": f"http://127.0.0.1:{PORT}",
    }
    return subprocess.run(
        [
            "docker",
            "compose",
            "--project-name",
            PROJECT,
            "--env-file",
            str(CONFIG),
            "-f",
            "compose.yaml",
            "-f",
            "compose.backend.yaml",
            "-f",
            "compose.gateway.yaml",
            "-f",
            "compose.app.yaml",
            *args,
        ],
        check=True,
        env=env,
        **kwargs,
    )


def up(*services):
    compose("up", "-d", "--wait", "--wait-timeout", TIMEOUT, *services)


def migrate(*args):
    compose(
        "run",
        "--rm",
        "--no-deps",
        "-T",
        "backend",
        "alembic",
        "-c",
        "apps/backend/alembic.ini",
        *args,
    )


def db(*args, **kwargs):
    return compose(
        "exec",
        "-T",
        "postgres",
        "sh",
        "-ec",
        'export PGPASSWORD="$POSTGRES_PASSWORD"; exec "$@" -h 127.0.0.1 '
        '-U "$POSTGRES_USER" -d "$POSTGRES_DB"',
        "verix-db",
        *args,
        **kwargs,
    )


def volume_exists():
    result = command(
        [
            "docker",
            "volume",
            "ls",
            "-q",
            "--filter",
            f"label=com.docker.compose.project={PROJECT}",
        ],
        capture_output=True,
        text=True,
    )
    return bool(result.stdout.strip())


def effective_config():
    result = compose("config", "--format", "json", capture_output=True, text=True)
    services = json.loads(result.stdout)["services"]
    environment = services["backend"]["environment"]
    values = {key: environment[key] for key in CONFIG_KEYS if key in environment}
    for key in ("POSTGRES_PASSWORD", "REDIS_PASSWORD", "RABBITMQ_DEFAULT_PASS"):
        if str(values[key]).strip() in ("", "replace-me"):
            raise ValueError(f"Set a private value for {key}.")
    return values


def backup(directory):
    directory.mkdir(parents=True, exist_ok=True, mode=0o700)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S")  # noqa: UP017
    target = directory / f"verix-{stamp}-{secrets.token_hex(4)}"
    with tempfile.TemporaryDirectory(prefix=".verix-backup-", dir=directory) as staging:
        tmp = Path(staging)
        effective_config()
        if not volume_exists():
            raise ValueError("The local platform has no existing data volumes.")
        up("postgres")
        private_write(tmp / "foundation.env", CONFIG.read_bytes())
        with (tmp / "database.dump").open("xb") as dump:
            db("pg_dump", "--format=custom", "--no-owner", "--no-acl", stdout=dump)
        os.chmod(tmp / "database.dump", 0o600)
        (tmp / "manifest.json").write_text(
            json.dumps({"format": 1, "postgres_major": 18}) + "\n"
        )
        tmp.rename(target)
    print(f"Backup created at {target}", flush=True)


def restore(source, confirmation):
    if confirmation != PROJECT:
        raise ValueError(f"Restore requires CONFIRM={PROJECT}.")
    if volume_exists():
        raise ValueError(
            "Restore requires a fresh Compose project without existing platform volumes."
        )
    if json.loads((source / "manifest.json").read_text()) != {
        "format": 1,
        "postgres_major": 18,
    }:
        raise ValueError("Unsupported backup format.")
    config = (source / "foundation.env").read_bytes()
    dump_path = source / "database.dump"
    with dump_path.open("rb") as dump:
        if dump.read(5) != b"PGDMP":
            raise ValueError("Expected a PostgreSQL custom-format dump.")
    if CONFIG.is_symlink() or (CONFIG.exists() and CONFIG.read_bytes() != config):
        raise ValueError(
            "Existing .env.foundation differs from the backup configuration."
        )
    if not CONFIG.exists():
        private_write(CONFIG, config)
    ensure_config()
    effective_config()
    up("postgres")
    # Single-transaction restore requires a seekable archive inside the container.
    remote_file = compose(
        "exec", "-T", "postgres", "mktemp", capture_output=True, text=True
    ).stdout.strip()
    try:
        with dump_path.open("rb") as dump:
            compose(
                "exec",
                "-T",
                "postgres",
                "sh",
                "-ec",
                'cat > "$1"',
                "verix-restore",
                remote_file,
                stdin=dump,
            )
        db(
            "pg_restore",
            "--single-transaction",
            "--exit-on-error",
            "--no-owner",
            "--no-acl",
            remote_file,
        )
    finally:
        compose("exec", "-T", "postgres", "rm", "-f", remote_file)
    print("Database restored. Run make app-up to start the platform.", flush=True)


def logs():
    values = effective_config()
    redact = re.compile(
        "|".join(
            re.escape(str(values[key]))
            for key in (
                "POSTGRES_PASSWORD",
                "REDIS_PASSWORD",
                "RABBITMQ_DEFAULT_PASS",
                "VERIX_AUTH_SIGNING_KEY",
            )
            if values.get(key)
        )
    )
    output = compose("logs", "--no-color", "--tail=100", capture_output=True, text=True)
    print(redact.sub("[REDACTED]", output.stdout), end="")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "action",
        choices=(
            "up",
            "stop",
            "restart",
            "status",
            "logs",
            "upgrade",
            "backup",
            "restore",
            "admin",
        ),
    )
    parser.add_argument("--backup-dir", type=Path, default=Path("backups"))
    parser.add_argument("--source", type=Path)
    parser.add_argument("--confirm", default="")
    parser.add_argument("--username", default="operator")
    args = parser.parse_args()
    os.umask(0o077)
    with Path(".verix-app.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if args.action == "restore":
            if args.source is None:
                raise ValueError("Set BACKUP to the backup directory.")
            restore(args.source, args.confirm)
            return
        if args.action in ("stop", "status", "logs") and not CONFIG.exists():
            print("The local platform has not been initialized. Run make app-up.")
            return
        ensure_config()
        if args.action == "stop":
            compose("stop")
        elif args.action == "status":
            compose("ps", "--all")
        elif args.action == "logs":
            logs()
        elif args.action == "backup":
            backup(args.backup_dir)
        elif args.action == "admin":
            compose(
                "run",
                "--rm",
                "--no-deps",
                "backend",
                "python",
                "-m",
                "verix.admin",
                "--username",
                args.username,
            )
        else:
            effective_config()
            if args.action in ("up", "upgrade"):
                compose("build", "backend", "gateway")
            up("postgres", "redis", "rabbitmq")
            if args.action == "upgrade":
                compose("stop", *SERVICES)
                backup(args.backup_dir)
                migrate("upgrade", "head")
            elif args.action == "up":
                # Existing databases with an unapplied migration use the backup-first path.
                revision = compose(
                    "run",
                    "--rm",
                    "--no-deps",
                    "-T",
                    "backend",
                    "alembic",
                    "-c",
                    "apps/backend/alembic.ini",
                    "current",
                    capture_output=True,
                    text=True,
                ).stdout.strip()
                if revision:
                    try:
                        migrate("current", "--check-heads")
                    except subprocess.CalledProcessError:
                        raise ValueError(
                            "Database revision check failed. For a supported upgrade, run make app-upgrade."
                        ) from None
                else:
                    migrate("upgrade", "head")
            else:
                migrate("current", "--check-heads")
                compose("stop", *SERVICES)
            up()
            print(f"VERIX is available at http://127.0.0.1:{PORT}/")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.CalledProcessError) as exc:
        print(
            f"VERIX local operation failed: {type(exc).__name__}: "
            f"{exc if isinstance(exc, ValueError) else 'see the preceding Docker output and local runbook'}",
            file=sys.stderr,
        )
        sys.exit(1)
