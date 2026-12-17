"""Configuração do backend.

Os limites do produto (definidos no PRD) ficam como constantes. Só o que muda
de um ambiente para outro é lido de variáveis de ambiente (prefixo NIGHTWATCH_)
ou de um arquivo `.env` na pasta onde a API é iniciada.
"""

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

APP_NAME = "NightWatch Detection Lab API"
APP_VERSION = "0.1.0"

# Limites do lote (PRD, premissas e critério 1.4).
MAX_BODY_BYTES = 2 * 1024 * 1024
MAX_EVENTS = 10_000

# Limites dos parâmetros das regras AUTH-001 e AUTH-002 (PRD, critérios 2.7 e 3.10).
MIN_FAILURES_MIN = 2
MIN_FAILURES_MAX = 100
WINDOW_SECONDS_MIN = 1
WINDOW_SECONDS_MAX = 3_600

# Tamanho máximo dos campos de texto de um evento.
MAX_ID_LENGTH = 128
MAX_USERNAME_LENGTH = 256

# Quantos problemas de validação são devolvidos, no máximo, em uma resposta de erro.
MAX_ERROR_DETAILS = 50


class Settings(BaseSettings):
    """Configurações que dependem do ambiente de execução."""

    model_config = SettingsConfigDict(env_prefix="NIGHTWATCH_", env_file=".env", extra="ignore")

    # 5173: `npm run dev`; 4173: `npm run preview` (build do frontend).
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173"
    )
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
