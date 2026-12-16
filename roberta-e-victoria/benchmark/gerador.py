"""Gerador de lotes sintéticos de eventos de autenticação, reproduzíveis por seed.

Cada lote mistura dois tipos de evento:

- **Tráfego legítimo**: logins de usuários comuns, em horário comercial, com falhas
  ocasionais. É construído para nunca disparar regra: cada IP legítimo tem no máximo
  4 falhas no lote inteiro, e os sucessos ficam entre 08:05 e 17:55 no horário de
  São Paulo.
- **Cenários controlados**: conjuntos de eventos que disparam (ou quase disparam) a
  AUTH-001, a AUTH-002 e a AUTH-003, cada um com IP exclusivo. O resultado esperado de
  cada cenário é registrado a partir da construção, sem executar o motor de detecção.

Os resultados esperados valem para os parâmetros padrão da API.

Uso, na raiz do projeto:
    python -m benchmark.gerador                    # 100, 1.000, 5.000 e 10.000 eventos
    python -m benchmark.gerador --eventos 2500 --seed 7 --saida /tmp/lotes
"""

from __future__ import annotations

import argparse
import ipaddress
import json
import random
from collections import Counter
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from itertools import chain
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from backend.config import MAX_EVENTS

VERSAO_FORMATO = 1
SEED_PADRAO = 2026
TAMANHOS_PADRAO = (100, 1_000, 5_000, 10_000)
EVENTOS_POR_CONJUNTO = 500  # um conjunto de cenários a cada 500 eventos
MIN_EVENTOS = 60  # cabe um conjunto completo de cenários (no máximo 50 eventos)
PASTA_PADRAO = Path(__file__).resolve().parent / "amostras"

FUSO_POLITICA = ZoneInfo("America/Sao_Paulo")
DIAS = tuple(date(2026, 12, 7) + timedelta(days=n) for n in range(5))  # segunda a sexta
INICIO_SEGURO = time(8, 5)
FIM_SEGURO = time(17, 55)
MAX_FALHAS_POR_IP_LEGITIMO = 4
TAXA_FALHA_LEGITIMA = 0.08
USUARIOS_ALVO = ("admin", "root", "suporte", "financeiro", "rh", "ti")


@dataclass
class _Evento:
    instante: datetime  # UTC
    ip: str  # como será escrito no arquivo
    usuario: str
    status: str
    no_fuso_local: bool = False
    id: str = ""

    def para_json(self) -> dict[str, str]:
        if self.no_fuso_local:
            carimbo = self.instante.astimezone(FUSO_POLITICA).isoformat()
        else:
            carimbo = self.instante.strftime("%Y-%m-%dT%H:%M:%SZ")
        return {
            "id": self.id,
            "timestamp": carimbo,
            "source_ip": self.ip,
            "username": self.usuario,
            "status": self.status,
        }


@dataclass
class _Cenario:
    conjunto: int
    regra: str
    gera_alerta: bool
    descricao: str
    eventos: list[_Evento]
    evidencias: list[_Evento] = field(default_factory=list)
    usuario_do_alerta: str | None = None
    falhas_no_alerta: int | None = None


@dataclass(frozen=True)
class Configuracao:
    eventos: int
    seed: int = SEED_PADRAO
    conjuntos: int | None = None  # None: um conjunto a cada 500 eventos (mínimo 1)

    def conjuntos_efetivos(self) -> int:
        if self.conjuntos is not None:
            return self.conjuntos
        return max(1, self.eventos // EVENTOS_POR_CONJUNTO)


@dataclass(frozen=True)
class Lote:
    eventos: list[dict[str, str]]
    esperado: dict[str, Any]

    def corpo(self) -> bytes:
        """Corpo de `POST /api/analyze`, com um evento por linha."""
        linhas = ",\n".join(json.dumps(evento, separators=(",", ":")) for evento in self.eventos)
        return ('{"events":[\n' + linhas + "\n]}\n").encode("utf-8")


# ---------------------------------------------------------------------------
# Endereços e horários
# ---------------------------------------------------------------------------


def _ips(prefixos_v4: tuple[str, ...], rede_v6: str) -> Iterator[str]:
    """IPs de faixas reservadas para documentação (RFC 5737 e 2001:db8::/32)."""
    for prefixo in prefixos_v4:
        for final in range(1, 255):
            yield f"{prefixo}.{final}"
    for endereco in ipaddress.IPv6Network(rede_v6).hosts():
        yield str(endereco)


def _grafia(ip: str, rng: random.Random) -> str:
    """Às vezes escreve um IPv6 por extenso, para exercitar a normalização."""
    endereco = ipaddress.ip_address(ip)
    if endereco.version == 6 and rng.random() < 0.3:
        return endereco.exploded.upper() if rng.random() < 0.5 else endereco.exploded
    return ip


def _canonico(ip: str) -> str:
    return str(ipaddress.ip_address(ip))


def _instante(dia: date, hora_local: time) -> datetime:
    return datetime.combine(dia, hora_local, tzinfo=FUSO_POLITICA).astimezone(UTC)


def _hora_aleatoria(rng: random.Random, inicio: time, fim: time) -> time:
    a = inicio.hour * 3600 + inicio.minute * 60 + inicio.second
    b = fim.hour * 3600 + fim.minute * 60 + fim.second
    s = rng.randint(a, b)
    return time(s // 3600, s % 3600 // 60, s % 60)


# ---------------------------------------------------------------------------
# Cenários controlados
# ---------------------------------------------------------------------------


class _Fabrica:
    def __init__(self, rng: random.Random) -> None:
        self.rng = rng
        # Alterna IPv4 e IPv6; quando os 254 IPv4 acabam, segue só com IPv6.
        v4, v6 = _ips(("203.0.113",), "2001:db8:ffff::/112"), _ips((), "2001:db8:a::/112")
        alternados = (ip for par in zip(v4, v6, strict=False) for ip in par)
        self._ips_cenario = chain(alternados, v6)

    def ip(self) -> str:
        return next(self._ips_cenario)

    def inicio_comercial(self) -> datetime:
        """Instante entre 08:10 e 17:30 locais: o cenário mais longo (601 s) cabe no horário."""
        return _instante(
            self.rng.choice(DIAS), _hora_aleatoria(self.rng, time(8, 10), time(17, 30))
        )

    def evento(self, instante: datetime, ip: str, usuario: str, status: str) -> _Evento:
        return _Evento(instante, _grafia(ip, self.rng), usuario, status, self.rng.random() < 0.3)

    def falhas(
        self, inicio: datetime, passos: list[int], ip: str, usuarios: list[str]
    ) -> list[_Evento]:
        return [
            self.evento(inicio + timedelta(seconds=passo), ip, usuario, "failure")
            for passo, usuario in zip(passos, usuarios, strict=True)
        ]


def _cenarios_auth_001(f: _Fabrica, conjunto: int) -> list[_Cenario]:
    rng = f.rng
    cenarios = []

    total = rng.randint(5, 8)
    passo = rng.randint(20, 45)  # 5 falhas em no máximo 180 s
    ip = f.ip()
    usuarios = [rng.choice(USUARIOS_ALVO) for _ in range(total)]
    falhas = f.falhas(f.inicio_comercial(), [n * passo for n in range(total)], ip, usuarios)
    cenarios.append(
        _Cenario(
            conjunto,
            "AUTH-001",
            True,
            f"{total} falhas do mesmo IP, uma a cada {passo} s, contra contas variadas",
            falhas,
            evidencias=falhas[:5],
            falhas_no_alerta=5,
        )
    )

    falhas = f.falhas(
        f.inicio_comercial(),
        [n * 75 for n in range(5)],
        f.ip(),
        [rng.choice(USUARIOS_ALVO) for _ in range(5)],
    )
    cenarios.append(
        _Cenario(
            conjunto,
            "AUTH-001",
            True,
            "5 falhas do mesmo IP em exatamente 300 s (limite inclusivo da janela)",
            falhas,
            evidencias=falhas,
            falhas_no_alerta=5,
        )
    )

    passo = rng.randint(20, 60)
    falhas = f.falhas(
        f.inicio_comercial(),
        [n * passo for n in range(4)],
        f.ip(),
        [rng.choice(USUARIOS_ALVO) for _ in range(4)],
    )
    cenarios.append(
        _Cenario(
            conjunto,
            "AUTH-001",
            False,
            f"4 falhas do mesmo IP em {3 * passo} s (abaixo do limiar)",
            falhas,
        )
    )

    falhas = f.falhas(
        f.inicio_comercial(),
        [n * 76 for n in range(5)],
        f.ip(),
        [rng.choice(USUARIOS_ALVO) for _ in range(5)],
    )
    cenarios.append(
        _Cenario(
            conjunto,
            "AUTH-001",
            False,
            "5 falhas do mesmo IP em 304 s (fora da janela de 300 s)",
            falhas,
        )
    )
    return cenarios


def _cenarios_auth_002(f: _Fabrica, conjunto: int) -> list[_Cenario]:
    # Falhas a cada 90 s: quaisquer 5 delas ocupam 360 s, então a AUTH-001 nunca dispara.
    rng = f.rng
    cenarios = []

    total = rng.choice((5, 6))
    ip, usuario = f.ip(), f"alvo{conjunto:02d}a"
    inicio = f.inicio_comercial()
    falhas = f.falhas(inicio, [n * 90 for n in range(total)], ip, [usuario] * total)
    sucesso = f.evento(falhas[-1].instante + timedelta(seconds=60), ip, usuario, "success")
    cenarios.append(
        _Cenario(
            conjunto,
            "AUTH-002",
            True,
            f"{total} falhas e um sucesso do mesmo IP e conta em {(total - 1) * 90 + 60} s",
            [*falhas, sucesso],
            evidencias=[*falhas, sucesso],
            usuario_do_alerta=usuario,
            falhas_no_alerta=total,
        )
    )

    ip, usuario = f.ip(), f"alvo{conjunto:02d}h"
    inicio = f.inicio_comercial()
    falhas = f.falhas(inicio, [n * 90 for n in range(5)], ip, [usuario] * 5)
    sucesso = f.evento(inicio + timedelta(seconds=600), ip, usuario, "success")
    cenarios.append(
        _Cenario(
            conjunto,
            "AUTH-002",
            True,
            "5 falhas e um sucesso com exatamente 600 s entre a primeira falha e o sucesso",
            [*falhas, sucesso],
            evidencias=[*falhas, sucesso],
            usuario_do_alerta=usuario,
            falhas_no_alerta=5,
        )
    )

    ip, usuario = f.ip(), f"alvo{conjunto:02d}b"
    inicio = f.inicio_comercial()
    falhas = f.falhas(inicio, [n * 90 for n in range(4)], ip, [usuario] * 4)
    sucesso = f.evento(falhas[-1].instante + timedelta(seconds=60), ip, usuario, "success")
    cenarios.append(
        _Cenario(
            conjunto,
            "AUTH-002",
            False,
            "4 falhas e um sucesso do mesmo IP e conta (abaixo do limiar)",
            [*falhas, sucesso],
        )
    )

    ip, usuario = f.ip(), f"alvo{conjunto:02d}c"
    inicio = f.inicio_comercial()
    falhas = f.falhas(inicio, [n * 90 for n in range(5)], ip, [usuario] * 5)
    sucesso = f.evento(inicio + timedelta(seconds=601), ip, usuario, "success")
    cenarios.append(
        _Cenario(
            conjunto,
            "AUTH-002",
            False,
            "5 falhas e um sucesso, com 601 s entre a primeira falha e o sucesso",
            [*falhas, sucesso],
        )
    )
    return cenarios


def _cenarios_auth_003(f: _Fabrica, conjunto: int) -> list[_Cenario]:
    rng = f.rng
    noite = (
        _hora_aleatoria(rng, time(19, 0), time(23, 59, 59))
        if rng.random() < 0.5
        else _hora_aleatoria(rng, time(0, 0), time(6, 59, 59))
    )
    casos = (
        (noite, True, f"sucesso às {noite:%H:%M:%S} no horário de São Paulo"),
        (time(18, 0), True, "sucesso exatamente às 18:00:00 (fim exclusivo)"),
        (time(8, 0), False, "sucesso exatamente às 08:00:00 (início inclusivo)"),
        (time(17, 59, 59), False, "sucesso às 17:59:59 (ainda dentro do horário)"),
    )
    cenarios = []
    for n, (hora, gera_alerta, descricao) in enumerate(casos):
        usuario = f"alvo{conjunto:02d}{'defg'[n]}"
        evento = f.evento(_instante(rng.choice(DIAS), hora), f.ip(), usuario, "success")
        cenarios.append(
            _Cenario(
                conjunto,
                "AUTH-003",
                gera_alerta,
                descricao,
                [evento],
                evidencias=[evento] if gera_alerta else [],
                usuario_do_alerta=usuario if gera_alerta else None,
            )
        )
    return cenarios


# ---------------------------------------------------------------------------
# Tráfego legítimo
# ---------------------------------------------------------------------------


def _trafego_legitimo(rng: random.Random, total: int) -> list[_Evento]:
    ips = _ips(("198.51.100", "192.0.2"), "2001:db8:b::/112")
    quantidade_usuarios = max(5, total // 20)
    usuarios = {
        f"usuario{n:04d}": [next(ips) for _ in range(rng.choice((1, 1, 2)))]
        for n in range(1, quantidade_usuarios + 1)
    }
    nomes = list(usuarios)
    falhas_por_ip: Counter[str] = Counter()
    eventos = []
    for _ in range(total):
        usuario = rng.choice(nomes)
        ip = rng.choice(usuarios[usuario])
        falha = (
            rng.random() < TAXA_FALHA_LEGITIMA and falhas_por_ip[ip] < MAX_FALHAS_POR_IP_LEGITIMO
        )
        falhas_por_ip[ip] += falha
        instante = _instante(rng.choice(DIAS), _hora_aleatoria(rng, INICIO_SEGURO, FIM_SEGURO))
        eventos.append(
            _Evento(
                instante,
                _grafia(ip, rng),
                usuario,
                "failure" if falha else "success",
                rng.random() < 0.3,
            )
        )
    return eventos


# ---------------------------------------------------------------------------
# Montagem do lote
# ---------------------------------------------------------------------------


def gerar(config: Configuracao) -> Lote:
    """Gera o lote e o resultado esperado. Mesma configuração, mesmo resultado."""
    conjuntos = config.conjuntos_efetivos()
    if not MIN_EVENTOS <= config.eventos <= MAX_EVENTS:
        raise ValueError(f"eventos deve estar entre {MIN_EVENTOS} e {MAX_EVENTS}.")
    if conjuntos < 0:
        raise ValueError("conjuntos não pode ser negativo.")

    rng = random.Random(config.seed)
    fabrica = _Fabrica(rng)
    cenarios = [
        cenario
        for conjunto in range(1, conjuntos + 1)
        for gerar_cenarios in (_cenarios_auth_001, _cenarios_auth_002, _cenarios_auth_003)
        for cenario in gerar_cenarios(fabrica, conjunto)
    ]
    eventos_cenarios = [evento for cenario in cenarios for evento in cenario.eventos]
    restantes = config.eventos - len(eventos_cenarios)
    if restantes < 0:
        raise ValueError(
            f"{conjuntos} conjuntos de cenários exigem {len(eventos_cenarios)} eventos; "
            f"o lote tem {config.eventos}."
        )

    eventos = eventos_cenarios + _trafego_legitimo(rng, restantes)
    rng.shuffle(eventos)  # a API precisa ordenar os eventos por conta própria
    for numero, evento in enumerate(eventos, start=1):
        evento.id = f"E{numero:05d}"

    return Lote(
        eventos=[evento.para_json() for evento in eventos],
        esperado=_esperado(config, conjuntos, eventos, cenarios),
    )


def _esperado(
    config: Configuracao, conjuntos: int, eventos: list[_Evento], cenarios: list[_Cenario]
) -> dict[str, Any]:
    alertas = sorted(
        (
            {
                "rule_id": cenario.regra,
                "source_ip": _canonico(cenario.eventos[0].ip),
                "username": cenario.usuario_do_alerta,
                "failure_count": cenario.falhas_no_alerta,
                "evidence_ids": [evento.id for evento in cenario.evidencias],
            }
            for cenario in cenarios
            if cenario.gera_alerta
        ),
        key=chave_do_alerta,
    )
    falhas = sum(evento.status == "failure" for evento in eventos)
    por_regra = Counter(alerta["rule_id"] for alerta in alertas)
    return {
        "gerador": {
            "versao_formato": VERSAO_FORMATO,
            "seed": config.seed,
            "eventos": config.eventos,
            "conjuntos_de_cenarios": conjuntos,
        },
        "parametros": "Padrão da API: AUTH-001 5 falhas/300 s; AUTH-002 5 falhas/600 s; "
        "AUTH-003 08:00-18:00 America/Sao_Paulo.",
        "summary": {
            "total_events": len(eventos),
            "failed_events": falhas,
            "successful_events": len(eventos) - falhas,
            "total_alerts": len(alertas),
            "alerts_by_rule": {
                regra: por_regra[regra] for regra in ("AUTH-001", "AUTH-002", "AUTH-003")
            },
        },
        "alertas": alertas,
        "cenarios": [
            {
                "conjunto": cenario.conjunto,
                "regra": cenario.regra,
                "gera_alerta": cenario.gera_alerta,
                "descricao": cenario.descricao,
                "source_ip": _canonico(cenario.eventos[0].ip),
                "event_ids": [evento.id for evento in cenario.eventos],
            }
            for cenario in cenarios
        ],
    }


def chave_do_alerta(alerta: dict[str, Any]) -> tuple[str, str, list[str]]:
    return (alerta["rule_id"], alerta["source_ip"], alerta["evidence_ids"])


def nome_da_amostra(eventos: int) -> str:
    return f"sinteticos_{eventos:05d}"


def salvar(lote: Lote, pasta: Path) -> tuple[Path, Path]:
    """Grava o corpo da requisição e o resultado esperado, lado a lado."""
    pasta.mkdir(parents=True, exist_ok=True)
    base = nome_da_amostra(len(lote.eventos))
    corpo = pasta / f"{base}.json"
    esperado = pasta / f"{base}.esperado.json"
    corpo.write_bytes(lote.corpo())
    esperado.write_text(
        json.dumps(lote.esperado, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    return corpo, esperado


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument(
        "--eventos",
        type=int,
        action="append",
        help="quantidade de eventos (pode repetir); padrão: 100, 1000, 5000, 10000",
    )
    parser.add_argument("--seed", type=int, default=SEED_PADRAO)
    parser.add_argument("--conjuntos", type=int, help="conjuntos de cenários; padrão: 1 a cada 500")
    parser.add_argument("--saida", type=Path, default=PASTA_PADRAO)
    args = parser.parse_args(argv)

    for eventos in args.eventos or TAMANHOS_PADRAO:
        lote = gerar(Configuracao(eventos=eventos, seed=args.seed, conjuntos=args.conjuntos))
        corpo, _ = salvar(lote, args.saida)
        resumo = lote.esperado["summary"]
        print(
            f"{corpo}: {resumo['total_events']} eventos, "
            f"{resumo['total_alerts']} alertas esperados {resumo['alerts_by_rule']}"
        )


if __name__ == "__main__":
    main()
