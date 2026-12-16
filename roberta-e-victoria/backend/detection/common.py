"""Utilitários compartilhados pelas regras."""

from datetime import datetime


def elapsed_seconds(start: datetime, end: datetime) -> str:
    """Duração entre dois instantes, em segundos, sem casas decimais desnecessárias."""
    return f"{(end - start).total_seconds():g}"
