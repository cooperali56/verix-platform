from datetime import datetime
from typing import Literal

from pydantic import BaseModel


class Dependencies(BaseModel):
    postgres: bool
    redis: bool
    rabbitmq: bool


class Readiness(BaseModel):
    status: Literal["ready", "unavailable"]
    dependencies: Dependencies


class Heartbeat(BaseModel):
    sent_at: datetime
