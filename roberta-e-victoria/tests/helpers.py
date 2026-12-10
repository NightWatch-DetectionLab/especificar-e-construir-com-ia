"""Fábricas de dados sintéticos usadas pelos testes."""

from datetime import UTC, datetime, timedelta
from typing import Any

from backend.models.event import AuthStatus, Event

BASE_TIME = datetime(2026, 12, 9, 14, 0, tzinfo=UTC)
IP_X = "192.0.2.45"
IP_Y = "198.51.100.7"
USER_A = "usuario1"
USER_B = "usuario2"


def event(
    event_id: str,
    seconds: float = 0,
    *,
    status: AuthStatus = "failure",
    ip: str = IP_X,
    user: str = USER_A,
    base: datetime = BASE_TIME,
) -> Event:
    """Evento normalizado `seconds` segundos depois de `base`."""
    return Event(
        id=event_id,
        timestamp=base + timedelta(seconds=seconds),
        source_ip=ip,
        username=user,
        status=status,
    )


def failures(
    count: int, *, start: float = 0, step: float = 60, prefix: str = "F", **kwargs: Any
) -> list[Event]:
    """`count` falhas espaçadas por `step` segundos: F01, F02, ..."""
    return [
        event(f"{prefix}{n + 1:02d}", start + n * step, status="failure", **kwargs)
        for n in range(count)
    ]


def success(event_id: str, seconds: float = 0, **kwargs: Any) -> Event:
    return event(event_id, seconds, status="success", **kwargs)


def event_payload(
    event_id: str,
    timestamp: str = "2026-12-09T14:00:00Z",
    *,
    ip: str = IP_X,
    user: str = USER_A,
    status: str = "failure",
) -> dict[str, Any]:
    """Evento no formato JSON de entrada da API."""
    return {
        "id": event_id,
        "timestamp": timestamp,
        "source_ip": ip,
        "username": user,
        "status": status,
    }


def concept_sample() -> list[dict[str, Any]]:
    """Amostra E01–E07 do Conceito Inicial v0.1 (PRD, critério 5.4)."""
    return [
        event_payload("E01", "2026-12-09T14:00:00Z"),
        event_payload("E02", "2026-12-09T14:01:00Z"),
        event_payload("E03", "2026-12-09T14:01:00Z", ip="192.0.2.10"),
        event_payload("E04", "2026-12-09T14:02:00Z"),
        event_payload("E05", "2026-12-09T14:03:00Z"),
        event_payload("E06", "2026-12-09T14:03:00Z", status="success"),
        event_payload("E07", "2026-12-09T14:04:00Z"),
    ]
