from asyncio import run
from urllib.parse import quote
from uuid import UUID

from celery import Celery
from celery.signals import heartbeat_sent, setup_logging
from kombu import Exchange, Queue

from verix.core.config import InfrastructureSettings
from verix.core.logging import configure_logging

from .status import Heartbeat

EXECUTE_TASK = "verix.tasks.execute"
QUEUES = ("maintenance", "health")
settings = InfrastructureSettings.model_validate({})


def broker_url(config: InfrastructureSettings) -> str:
    user = quote(config.rabbitmq_user, safe="")
    password = quote(config.rabbitmq_password.get_secret_value(), safe="")
    vhost = quote(config.rabbitmq_vhost, safe="")
    host = config.rabbitmq_host
    if ":" in host and not host.startswith("["):
        host = f"[{host}]"
    return f"amqp://{user}:{password}@{host}:{config.rabbitmq_port}/{vhost}"


app = Celery("verix", broker=broker_url(settings))
app.conf.update(
    accept_content=["json"],
    task_serializer="json",
    task_ignore_result=True,
    task_default_delivery_mode="persistent",
    task_queues=tuple(
        Queue(queue, Exchange(queue, type="direct"), routing_key=queue, durable=True)
        for queue in QUEUES
    ),
    task_default_queue="maintenance",
    task_create_missing_queues=False,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    beat_max_loop_interval=2,
    worker_cancel_long_running_tasks_on_connection_loss=True,
    worker_enable_remote_control=False,
    beat_enable_remote_control=False,
    broker_connection_retry_on_startup=True,
    broker_connection_timeout=2,
    broker_transport_options={
        "confirm_publish": True,
        "read_timeout": 2,
        "write_timeout": 2,
    },
    beat_scheduler="verix.workers.scheduler:DatabaseScheduler",
    timezone="UTC",
)
worker_heartbeat = Heartbeat(settings, "worker")


@setup_logging.connect
def configure_worker_logs(**_kwargs: object) -> None:
    configure_logging(production=False)


@heartbeat_sent.connect
def record_worker_heartbeat(**_kwargs: object) -> None:
    worker_heartbeat.record()


@app.task(name=EXECUTE_TASK)
def execute(task_id: str) -> None:
    from .runtime import execute_task

    run(execute_task(settings, UUID(task_id)))
