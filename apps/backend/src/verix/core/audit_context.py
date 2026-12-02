from contextvars import ContextVar
from dataclasses import dataclass
from ipaddress import ip_address
from uuid import UUID, uuid4


@dataclass(slots=True)
class AuditContext:
    request_id: UUID
    source_ip: str | None
    actor_id: UUID | None = None
    handled: bool = False


context: ContextVar[AuditContext | None] = ContextVar("audit_context", default=None)


def request_context(request_id: UUID, host: str | None = None) -> AuditContext:
    try:
        source = str(ip_address(host)) if host else None
    except ValueError:
        source = None
    return AuditContext(request_id, source)


def current_context() -> AuditContext:
    return context.get() or request_context(uuid4())


def identify_actor(actor_id: UUID) -> None:
    request = context.get()
    if request is not None:
        request.actor_id = actor_id
