"""Alerta gerado por uma regra de detecção (modelo interno do motor)."""

from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True, slots=True)
class Alert:
    """Resultado padronizado de qualquer regra.

    `start_time` e `end_time` delimitam as evidências (iguais quando há um único
    evento). `failure_count` só é preenchido pelas regras que contam falhas.
    """

    rule_id: str
    rule_name: str
    message: str
    source_ip: str
    username: str | None
    start_time: datetime
    end_time: datetime
    failure_count: int | None
    evidence_ids: tuple[str, ...]

    def sort_key(self) -> tuple[datetime, str, tuple[str, ...]]:
        """Ordem estável: primeira evidência, regra e IDs de evidência."""
        return (self.start_time, self.rule_id, self.evidence_ids)
