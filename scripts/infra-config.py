"""Validate development credentials and display infrastructure logs."""

import argparse
import json
import re
import subprocess
import sys
from pathlib import Path


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=("check", "logs"))
    parser.add_argument("env_file", type=Path)
    args = parser.parse_args()

    if not args.env_file.is_file():
        print("ERROR: Set up the local .env file as described in README.md.", file=sys.stderr)
        return 1

    compose = ["docker", "compose", "--env-file", str(args.env_file), "-f", "compose.yaml"]
    try:
        config = subprocess.check_output(
            [*compose, "config", "--format", "json"], stderr=subprocess.DEVNULL
        )
        services = json.loads(config)["services"]
        rabbitmq = services["rabbitmq"]["environment"]
        passwords = {
            services["postgres"]["environment"]["POSTGRES_PASSWORD"],
            services["redis"]["environment"]["REDIS_PASSWORD"],
            rabbitmq["RABBITMQ_DEFAULT_PASS"],
        }
    except (OSError, subprocess.CalledProcessError, ValueError, KeyError):
        print("ERROR: Invalid Compose configuration. Check Docker Compose and the required .env values.", file=sys.stderr)
        return 1

    if "replace-me" in passwords or rabbitmq["RABBITMQ_DEFAULT_USER"] == "guest":
        print("ERROR: Replace example passwords and use a RabbitMQ account other than guest.", file=sys.stderr)
        return 1
    if any("\r" in password or "\n" in password for password in passwords):
        print("ERROR: Use single-line passwords for the local Compose services.", file=sys.stderr)
        return 1

    if args.action == "check":
        return 0

    configured_passwords = re.compile(
        "|".join(re.escape(value) for value in sorted(passwords, key=len, reverse=True))
    )
    with subprocess.Popen(
        [*compose, "logs", "--no-color", "--tail=100"],
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        errors="replace",
    ) as logs:
        assert logs.stdout is not None
        for line in logs.stdout:
            print(configured_passwords.sub("[REDACTED]", line), end="")
        return logs.wait()


if __name__ == "__main__":
    sys.exit(main())
