"""Middlewares ASGI: limite de tamanho do corpo e log estruturado por requisição."""

import json
import logging
from time import perf_counter
from uuid import uuid4

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from backend.api.errors import internal_error_response, payload_too_large_response

logger = logging.getLogger("nightwatch")


class BodySizeLimitMiddleware:
    """Rejeita com 413 corpos acima de `max_bytes`, antes de qualquer parse de JSON.

    Confere o Content-Length declarado e também os bytes efetivamente recebidos.
    """

    def __init__(self, app: ASGIApp, max_bytes: int) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        declared = Headers(scope=scope).get("content-length", "")
        if declared.isdigit() and int(declared) > self.max_bytes:
            await payload_too_large_response(self.max_bytes)(scope, receive, send)
            return

        body = bytearray()
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body.extend(message.get("body", b""))
            if len(body) > self.max_bytes:
                await payload_too_large_response(self.max_bytes)(scope, receive, send)
                return
            if not message.get("more_body", False):
                break

        await self.app(scope, _replay(bytes(body), receive), send)


def _replay(body: bytes, receive: Receive) -> Receive:
    delivered = False

    async def replay() -> Message:
        nonlocal delivered
        if not delivered:
            delivered = True
            return {"type": "http.request", "body": body, "more_body": False}
        return await receive()

    return replay


class RequestLogMiddleware:
    """Registra método, rota, status e duração. Nunca registra o corpo da requisição.

    Também converte erros inesperados em 500 `INTERNAL_ERROR`. Fazer isso aqui, e não só
    no tratador de `Exception` do FastAPI (que roda fora de todos os middlewares), garante
    que a resposta passe pelo CORS e leve o X-Request-ID; sem o CORS o navegador esconde
    a resposta e o frontend só vê uma falha de comunicação.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = uuid4().hex
        scope.setdefault("state", {})["request_id"] = request_id
        started = perf_counter()
        status_code = 500
        response_started = False

        async def send_with_request_id(message: Message) -> None:
            nonlocal status_code, response_started
            if message["type"] == "http.response.start":
                response_started = True
                status_code = message["status"]
                MutableHeaders(scope=message).append("X-Request-ID", request_id)
            await send(message)

        try:
            await self.app(scope, receive, send_with_request_id)
        except Exception:
            if response_started:
                raise
            logger.exception(
                "unexpected_error request_id=%s path=%s", request_id, scope.get("path")
            )
            await internal_error_response()(scope, receive, send_with_request_id)
        finally:
            logger.info(
                json.dumps(
                    {
                        "event": "http_request",
                        "request_id": request_id,
                        "method": scope.get("method"),
                        "path": scope.get("path"),
                        "status": status_code,
                        "duration_ms": round((perf_counter() - started) * 1000, 2),
                    }
                )
            )
