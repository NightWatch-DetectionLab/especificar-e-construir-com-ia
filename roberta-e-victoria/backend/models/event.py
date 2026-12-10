"""Evento de autenticação já validado e normalizado (modelo interno do motor)."""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

AuthStatus = Literal["success", "failure"]


@dataclass(frozen=True, slots=True)
class Event:
    """Evento pronto para as regras: timestamp em UTC e IP na forma canônica."""

    id: str
    timestamp: datetime
    source_ip: str
    username: str
    status: AuthStatus

    @property
    def is_success(self) -> bool:
        return self.status == "success"

    @property
    def is_failure(self) -> bool:
        return self.status == "failure"


def chronological(events: Iterable[Event]) -> list[Event]:
    """Ordena por instante; em empate, pelo `id` (PRD, critério 1.5)."""
    return sorted(events, key=lambda event: (event.timestamp, event.id))
