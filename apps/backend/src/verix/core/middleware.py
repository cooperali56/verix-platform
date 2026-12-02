from collections.abc import Awaitable, Callable
from time import monotonic
from uuid import uuid4

import structlog
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from verix.core.audit_context import context, request_context
from verix.core.errors import REQUEST_ID_HEADER, ErrorCode, error_response

log = structlog.stdlib.get_logger(__name__)


class RequestContextMiddleware:
    def __init__(
        self, app: ASGIApp, audit_response: Callable[[Scope, int], Awaitable[None]] | None = None
    ) -> None:
        self.app = app
        self.audit_response = audit_response

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        # Generate a server-owned ID so client-supplied values never enter logs.
        request_uuid = uuid4()
        request_id = str(request_uuid)
        peer = scope.get("client")
        audit_token = context.set(request_context(request_uuid, peer[0] if peer else None))
        audit_attempted = False
        rejected = False
        scope.setdefault("state", {})["request_id"] = request_id
        tokens = structlog.contextvars.bind_contextvars(request_id=request_id)
        started_at = monotonic()
        status: int | None = None

        async def send_with_id(message: Message) -> None:
            nonlocal status, audit_attempted, rejected
            if message["type"] == "http.response.start":
                next_status = int(message["status"])
                if self.audit_response is not None and not audit_attempted:
                    audit_attempted = True
                    try:
                        await self.audit_response(scope, next_status)
                    except Exception as exc:
                        log.error("audit_response_rejected", exception_type=type(exc).__name__)
                        response = error_response(
                            503, ErrorCode.SERVICE_UNAVAILABLE, "Service unavailable", request_id
                        )
                        status = 503
                        rejected = True
                        await response(scope, receive, send)
                        return
                status = next_status
                MutableHeaders(scope=message)[REQUEST_ID_HEADER] = request_id
            elif rejected:
                return
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        except Exception as exc:
            log.error("request_failed", exception_type=type(exc).__name__)
            if status is not None:
                raise RuntimeError("Response interrupted after headers were sent") from None
            response = error_response(
                500, ErrorCode.INTERNAL_ERROR, "Internal server error", request_id
            )
            await response(scope, receive, send_with_id)
        finally:
            route_path: object = getattr(scope.get("route"), "path", None)
            log.info(
                "request_complete",
                route=route_path if isinstance(route_path, str) else "unmatched",
                status_code=status,
                duration_ms=round((monotonic() - started_at) * 1000, 2),
            )
            context.reset(audit_token)
            structlog.contextvars.reset_contextvars(**tokens)
