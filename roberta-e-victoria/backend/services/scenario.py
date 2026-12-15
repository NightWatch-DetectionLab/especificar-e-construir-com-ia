"""Validação de cenário: compara os alvos esperados com os detectados, por regra.

Alvo de cada regra:
- AUTH-001: IP de origem.
- AUTH-002: par IP de origem + conta.
- AUTH-003: conta (premissa provisória; ver docs/decisoes-backend.md).

A comparação é por igualdade de conjuntos. IPs passam pela forma canônica
antes da comparação.
"""

from collections.abc import Callable, Sequence

from backend.detection import auth_001, auth_002, auth_003
from backend.models.alert import Alert
from backend.models.schemas import (
    ExpectedTargets,
    RuleValidationOut,
    ScenarioValidationOut,
    TargetPair,
)
from backend.services.normalizer import canonical_ip

Target = str | tuple[str, str]

_TARGET_OF: dict[str, Callable[[Alert], Target]] = {
    auth_001.RULE_ID: lambda alert: alert.source_ip,
    auth_002.RULE_ID: lambda alert: (alert.source_ip, alert.username or ""),
    auth_003.RULE_ID: lambda alert: alert.username or "",
}


def validate_scenario(
    expected: ExpectedTargets | None, alerts: Sequence[Alert]
) -> ScenarioValidationOut | None:
    """Devolve `None` quando nenhuma regra tem alvos esperados (PRD, critério 6.2)."""
    if expected is None:
        return None
    results = [
        _validate_rule(rule_id, targets, alerts)
        for rule_id, targets in _expected_by_rule(expected)
        if targets is not None
    ]
    if not results:
        return None
    return ScenarioValidationOut(passed=all(result.passed for result in results), rules=results)


def _expected_by_rule(expected: ExpectedTargets) -> list[tuple[str, set[Target] | None]]:
    auth_001_targets = (
        None if expected.auth_001 is None else {canonical_ip(ip) for ip in expected.auth_001}
    )
    auth_002_targets = (
        None
        if expected.auth_002 is None
        else {(canonical_ip(pair.source_ip), pair.username) for pair in expected.auth_002}
    )
    auth_003_targets = None if expected.auth_003 is None else set(expected.auth_003)
    return [
        (auth_001.RULE_ID, auth_001_targets),
        (auth_002.RULE_ID, auth_002_targets),
        (auth_003.RULE_ID, auth_003_targets),
    ]


def _validate_rule(
    rule_id: str, expected: set[Target], alerts: Sequence[Alert]
) -> RuleValidationOut:
    target_of = _TARGET_OF[rule_id]
    detected = {target_of(alert) for alert in alerts if alert.rule_id == rule_id}
    missing = expected - detected
    unexpected = detected - expected
    return RuleValidationOut(
        rule_id=rule_id,
        passed=not missing and not unexpected,
        expected=_present(expected),
        detected=_present(detected),
        missing=_present(missing),
        unexpected=_present(unexpected),
    )


def _present(targets: set[Target]) -> list[str | TargetPair]:
    return [
        TargetPair(source_ip=target[0], username=target[1]) if isinstance(target, tuple) else target
        for target in sorted(targets)
    ]
