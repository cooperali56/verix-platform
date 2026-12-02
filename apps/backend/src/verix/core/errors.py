from collections.abc import Mapping
from enum import StrEnum
from http import HTTPStatus

from fastapi import Request
from pydantic import BaseModel
from starlette.exceptions import HTTPException
from starlette.responses import JSONResponse

REQUEST_ID_HEADER = "X-Request-ID"


class ErrorCode(StrEnum):
    BAD_REQUEST = "bad_request"
    UNAUTHENTICATED = "unauthenticated"
    FORBIDDEN = "forbidden"
    NOT_FOUND = "not_found"
    METHOD_NOT_ALLOWED = "method_not_allowed"
    CONFLICT = "conflict"
    VALIDATION_ERROR = "validation_error"
    RATE_LIMITED = "rate_limited"
    HTTP_ERROR = "http_error"
    SERVICE_UNAVAILABLE = "service_unavailable"
    INTERNAL_ERROR = "internal_error"


class ErrorResponse(BaseModel):
    code: ErrorCode
    message: str
    request_id: str


_HTTP_CODES = {
    400: ErrorCode.BAD_REQUEST,
    401: ErrorCode.UNAUTHENTICATED,
    403: ErrorCode.FORBIDDEN,
    404: ErrorCode.NOT_FOUND,
    405: ErrorCode.METHOD_NOT_ALLOWED,
    409: ErrorCode.CONFLICT,
    422: ErrorCode.VALIDATION_ERROR,
    429: ErrorCode.RATE_LIMITED,
    503: ErrorCode.SERVICE_UNAVAILABLE,
}


def error_response(
    status: int,
    code: ErrorCode,
    message: str,
    request_id: str,
    headers: Mapping[str, str] | None = None,
) -> JSONResponse:
    error = ErrorResponse(code=code, message=message, request_id=request_id)
    response = JSONResponse(error.model_dump(mode="json"), status_code=status, headers=headers)
    response.headers[REQUEST_ID_HEADER] = request_id
    return response


def request_id(request: Request) -> str:
    value: object = getattr(request.state, "request_id", None)
    if not isinstance(value, str):
        raise RuntimeError("Request ID middleware is required")
    return value


async def handle_http_error(request: Request, exc: Exception) -> JSONResponse:
    if not isinstance(exc, HTTPException):
        raise exc
    status = exc.status_code
    if status >= 500:
        code = _HTTP_CODES.get(status, ErrorCode.INTERNAL_ERROR)
        message = "Service unavailable" if status == 503 else "Internal server error"
    else:
        code = _HTTP_CODES.get(status, ErrorCode.HTTP_ERROR)
        message = HTTPStatus(status).phrase if status in HTTPStatus else "Request failed"
    return error_response(status, code, message, request_id(request), exc.headers)


async def handle_validation_error(request: Request, exc: Exception) -> JSONResponse:
    return error_response(
        422, ErrorCode.VALIDATION_ERROR, "Request validation failed", request_id(request)
    )
