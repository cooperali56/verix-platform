from asyncio import Runner
from collections.abc import Callable
from contextlib import AsyncExitStack

import structlog
from celery.beat import Scheduler

from verix.infrastructure.resources import Resources, open_resources
from verix.modules.tasks.registry import TASKS

from .celery_app import EXECUTE_TASK, settings
from .runtime import DISPATCH_VISIBILITY, Dispatch, confirm_dispatch, dispatch_tick
from .status import Heartbeat

log = structlog.stdlib.get_logger(__name__)


class DatabaseScheduler(Scheduler):
    """Poll durable work and schedule state while Beat supplies the service lifecycle."""

    def setup_schedule(self) -> None:
        self._heartbeat = Heartbeat(settings, "beat")
        self._runner = Runner()
        self._stack = AsyncExitStack()
        self._resources = self._runner.run(self._open())

    async def _open(self) -> Resources:
        return await self._stack.enter_async_context(open_resources(settings))

    def close(self) -> None:
        try:
            self._runner.run(self._stack.aclose())
        finally:
            self._runner.close()
            super().close()

    # Beat calls its scheduler's tick without arguments. Keep the base signature
    # for compatibility with the Celery scheduler interface.
    def tick(
        self,
        event_t: type[object] | None = None,
        min: Callable[..., object] | None = None,
        heappop: Callable[..., object] | None = None,
        heappush: Callable[..., object] | None = None,
    ) -> float:
        try:
            elected, deliveries = self._runner.run(dispatch_tick(self._resources))
        except Exception as exc:
            log.error("task_dispatch_tick_failed", exception_type=type(exc).__name__)
            return 2
        if elected:
            self._heartbeat.record()
        published: list[Dispatch] = []
        for delivery in deliveries:
            if not self._publish(delivery):
                break
            published.append(delivery)
        if published:
            try:
                self._runner.run(confirm_dispatch(self._resources, published))
            except Exception as exc:
                log.warning("task_publish_confirmation_failed", exception_type=type(exc).__name__)
        return 2

    def _publish(self, delivery: Dispatch) -> bool:
        try:
            self.app.send_task(
                EXECUTE_TASK,
                args=[str(delivery.id)],
                queue=delivery.queue,
                time_limit=TASKS[delivery.kind].timeout_seconds + 5,
                expires=DISPATCH_VISIBILITY,
                retry=False,
                confirm_timeout=2,
            )
        except Exception as exc:
            log.warning(
                "task_dispatch_publish_failed",
                task_id=str(delivery.id),
                exception_type=type(exc).__name__,
            )
            return False
        return True
