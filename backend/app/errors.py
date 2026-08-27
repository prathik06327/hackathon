"""Uniform error envelope for every endpoint.

Clients should never have to branch on which layer failed, so FastAPI's
default ``{"detail": ...}``, Pydantic's validation list, and unexpected
exceptions are all normalised to the same JSON shape.
"""

from __future__ import annotations

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger("attack-path")


def error_response(status: int, message: str, kind: str, details=None) -> JSONResponse:
    body = {"error": {"type": kind, "message": message, "status": status}}
    if details:
        body["error"]["details"] = details
    return JSONResponse(status_code=status, content=body)


def _describe_validation(exc: RequestValidationError) -> tuple[str, list]:
    """Turn Pydantic's error list into one readable sentence plus the detail."""
    details = []
    for err in exc.errors():
        location = ".".join(str(part) for part in err.get("loc", []) if part != "body")
        details.append(
            {"field": location or "body", "problem": err.get("msg", "invalid value")}
        )

    if len(details) == 1:
        message = f"Invalid request: {details[0]['field']} — {details[0]['problem']}."
    else:
        message = f"Invalid request: {len(details)} fields failed validation."
    return message, details


def install_error_handlers(app: FastAPI) -> None:
    """Register handlers so no reasonable bad input can produce a 500."""

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException):
        detail = exc.detail
        if isinstance(detail, dict):
            return error_response(
                exc.status_code,
                detail.get("message", "Request failed."),
                detail.get("type", "request_error"),
                detail.get("details"),
            )
        return error_response(exc.status_code, str(detail), "request_error")

    @app.exception_handler(RequestValidationError)
    async def validation_error(_: Request, exc: RequestValidationError):
        message, details = _describe_validation(exc)
        return error_response(422, message, "validation_error", details)

    @app.exception_handler(ValueError)
    async def value_error(_: Request, exc: ValueError):
        # Domain code signals bad input with ValueError subclasses; those are
        # the caller's problem to fix, not a server fault.
        return error_response(400, str(exc), "invalid_input")

    @app.exception_handler(Exception)
    async def unexpected_error(request: Request, exc: Exception):
        # Genuinely unexpected: log the trace server-side, but still answer in
        # the standard envelope rather than an HTML 500 page.
        logger.exception("Unhandled error on %s %s", request.method, request.url.path)
        return error_response(
            500,
            "The server hit an unexpected error while processing this request.",
            "internal_error",
        )
