"""Motor de detecção: executa as regras registradas e ordena os alertas.

Não depende da API. Recebe eventos normalizados e a configuração das regras e
devolve alertas. Para acrescentar uma regra, crie o módulo com `detect()` e
registre-o em `RULES`.
"""

from collections.abc import Callable, Sequence
from dataclasses import dataclass

from backend.detection import auth_001, auth_002, auth_003
from backend.models.alert import Alert
from backend.models.event import Event
from backend.models.rules import DetectionConfig

RuleRunner = Callable[[Sequence[Event], DetectionConfig], list[Alert]]


@dataclass(frozen=True, slots=True)
class RuleDefinition:
    rule_id: str
    name: str
    run: RuleRunner


RULES: tuple[RuleDefinition, ...] = (
    RuleDefinition(
        auth_001.RULE_ID,
        auth_001.RULE_NAME,
        lambda events, cfg: auth_001.detect(events, cfg.auth_001),
    ),
    RuleDefinition(
        auth_002.RULE_ID,
        auth_002.RULE_NAME,
        lambda events, cfg: auth_002.detect(events, cfg.auth_002),
    ),
    RuleDefinition(
        auth_003.RULE_ID,
        auth_003.RULE_NAME,
        lambda events, cfg: auth_003.detect(events, cfg.auth_003),
    ),
)

RULE_IDS: tuple[str, ...] = tuple(rule.rule_id for rule in RULES)


def run_detection(events: Sequence[Event], config: DetectionConfig | None = None) -> list[Alert]:
    """Executa todas as regras e devolve os alertas em ordem determinística."""
    config = config or DetectionConfig()
    alerts = [alert for rule in RULES for alert in rule.run(events, config)]
    return sorted(alerts, key=Alert.sort_key)
