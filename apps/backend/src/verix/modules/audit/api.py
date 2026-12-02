from collections.abc import Awaitable, Callable
from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import AwareDatetime, BaseModel, Field
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from verix.core.errors import ErrorResponse
from verix.core.http_auth import Token
from verix.shared.pagination import Page, PageQuery

from .contracts import Category, Outcome, Snapshot
from .models import AuditEvent
from .registry import EVENTS, EXPORT
from .service import transaction_event

EXPORT_LIMIT = 1000


class AuditFilters(BaseModel):
    category: Category | None = None
    outcome: Outcome | None = None
    actor_id: UUID | None = None
    module: str | None = Field(default=None, max_length=32)
    action: str | None = Field(default=None, max_length=64)
    start: AwareDatetime | None = None
    end: AwareDatetime | None = None

    def statement(self) -> Select[tuple[AuditEvent]]:
        if self.start is not None and self.end is not None and self.start >= self.end:
            raise HTTPException(422)
        query = select(AuditEvent)
        for column, value in (
            (AuditEvent.category, self.category),
            (AuditEvent.outcome, self.outcome),
            (AuditEvent.actor_id, self.actor_id),
            (AuditEvent.module, self.module),
            (AuditEvent.action, self.action),
        ):
            if value is not None:
                query = query.where(column == value)
        if self.start is not None:
            query = query.where(AuditEvent.occurred_at >= self.start)
        if self.end is not None:
            query = query.where(AuditEvent.occurred_at < self.end)
        return query


class EventDetails(BaseModel):
    id: UUID
    actor_id: UUID | None
    action: str
    module: str
    category: Category
    resource: str
    resource_id: str | None
    occurred_at: datetime
    outcome: Outcome
    request_id: UUID
    source_ip: str | None
    status_code: int | None
    before: Snapshot
    after: Snapshot


class EventOption(BaseModel):
    action: str
    module: str
    category: Category


def audit_router(
    sessions_for: Callable[[Request], async_sessionmaker[AsyncSession]],
    authorize: Callable[[Request, str, bool], Awaitable[UUID]],
) -> APIRouter:
    router = APIRouter(
        prefix="/audit",
        tags=["audit"],
        responses={status: {"model": ErrorResponse} for status in (401, 403, 404, 503)},
    )

    @router.get("/catalog")
    async def catalog(request: Request, token: Token, response: Response) -> list[EventOption]:
        await authorize(request, token, False)
        response.headers["Cache-Control"] = "no-store"
        return [
            EventOption(action=event.code, module=event.module, category=event.category)
            for event in EVENTS.values()
        ]

    @router.get("/events")
    async def events(
        request: Request,
        token: Token,
        response: Response,
        page: Annotated[PageQuery, Depends()],
        filters: Annotated[AuditFilters, Depends()],
    ) -> Page[EventDetails]:
        await authorize(request, token, False)
        response.headers["Cache-Control"] = "no-store"
        query = filters.statement()
        async with sessions_for(request)() as db:
            total = await db.scalar(select(func.count()).select_from(query.subquery()))
            rows = await db.scalars(
                query.order_by(AuditEvent.occurred_at.desc(), AuditEvent.id.desc())
                .limit(page.limit)
                .offset(page.offset)
            )
            return Page[EventDetails](
                items=[EventDetails.model_validate(row, from_attributes=True) for row in rows],
                total=total or 0,
                limit=page.limit,
                offset=page.offset,
            )

    @router.get("/events/{event_id}")
    async def event(
        request: Request, token: Token, response: Response, event_id: UUID
    ) -> EventDetails:
        await authorize(request, token, False)
        response.headers["Cache-Control"] = "no-store"
        async with sessions_for(request)() as db:
            row = await db.get(AuditEvent, event_id)
            if row is None:
                raise HTTPException(404)
            return EventDetails.model_validate(row, from_attributes=True)

    @router.get("/export")
    async def export(
        request: Request, token: Token, filters: Annotated[AuditFilters, Depends()]
    ) -> Response:
        actor_id = await authorize(request, token, True)
        async with sessions_for(request).begin() as db:
            rows = list(
                await db.scalars(
                    filters.statement()
                    .order_by(AuditEvent.occurred_at.desc(), AuditEvent.id.desc())
                    .limit(EXPORT_LIMIT)
                )
            )
            transaction_event(db, EXPORT, actor_id=actor_id, after={"count": len(rows)})
            body = "\n".join(
                EventDetails.model_validate(row, from_attributes=True).model_dump_json()
                for row in rows
            )
        return Response(
            content=body + "\n" if body else "",
            media_type="application/x-ndjson",
            headers={
                "Cache-Control": "no-store",
                "Content-Disposition": 'attachment; filename="verix-audit.ndjson"',
            },
        )

    return router
