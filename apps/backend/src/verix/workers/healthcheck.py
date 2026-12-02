"""Check the Redis heartbeat from inside a Compose execution service."""

from argparse import ArgumentParser

from redis import Redis
from redis.exceptions import RedisError

from verix.core.config import InfrastructureSettings


def main() -> int:
    parser = ArgumentParser()
    parser.add_argument("service", choices=("worker", "beat"))
    args = parser.parse_args()
    settings = InfrastructureSettings.model_validate({})
    try:
        with Redis(
            host=settings.redis_host,
            port=settings.redis_port,
            password=settings.redis_password.get_secret_value(),
            socket_timeout=1,
            socket_connect_timeout=1,
        ) as client:
            return 0 if client.get(f"verix:tasks:{args.service}") else 1
    except RedisError:
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
