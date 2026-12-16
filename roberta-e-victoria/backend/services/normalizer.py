"""Normalização: converte eventos validados no modelo interno usado pelas regras."""

from collections.abc import Iterable
from datetime import UTC
from ipaddress import ip_address

from backend.models.event import Event, chronological
from backend.models.schemas import EventIn


def canonical_ip(value: str) -> str:
    """Forma canônica do IP, para que grafias diferentes do mesmo endereço se igualem.

    Ex.: '2001:0DB8:0000::0001' -> '2001:db8::1'.
    """
    return str(ip_address(value))


def normalize_event(raw: EventIn) -> Event:
    return Event(
        id=raw.id,
        timestamp=raw.timestamp.astimezone(UTC),
        source_ip=canonical_ip(raw.source_ip),
        username=raw.username,
        status=raw.status,
    )


def normalize_events(raw_events: Iterable[EventIn]) -> list[Event]:
    """Converte para UTC, padroniza IPs e ordena por (timestamp, id)."""
    return chronological(normalize_event(raw) for raw in raw_events)
