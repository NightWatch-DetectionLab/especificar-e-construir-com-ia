"""Ponto de entrada da API: `uvicorn backend.main:app --reload`."""

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.errors import register_exception_handlers
from backend.api.middleware import BodySizeLimitMiddleware, RequestLogMiddleware
from backend.api.routes import router
from backend.config import APP_NAME, APP_VERSION, MAX_BODY_BYTES, get_settings

DESCRIPTION = (
    "Detector conceitual de atividades suspeitas em logs de autenticação. "
    "Regras: AUTH-001 (Possible Brute Force), AUTH-002 (Success After Failures) e "
    "AUTH-003 (Out-of-Hours Login). Os alertas indicam um possível comportamento "
    "suspeito e não confirmam uma invasão. Use apenas dados sintéticos."
)


def create_app() -> FastAPI:
    settings = get_settings()
    logging.basicConfig(
        level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s %(message)s"
    )

    app = FastAPI(title=APP_NAME, version=APP_VERSION, description=DESCRIPTION)
    app.include_router(router)
    register_exception_handlers(app)

    # O último middleware adicionado é o mais externo: CORS envolve tudo, inclusive o 413.
    app.add_middleware(BodySizeLimitMiddleware, max_bytes=MAX_BODY_BYTES)
    app.add_middleware(RequestLogMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
        expose_headers=["X-Request-ID"],
    )
    return app


app = create_app()
