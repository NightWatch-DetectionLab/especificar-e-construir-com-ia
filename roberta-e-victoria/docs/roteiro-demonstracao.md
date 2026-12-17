# Roteiro de demonstração

Duas versões: o **roteiro de 4 minutos** (formato da apresentação da Aula 10: 4 min + 1 min de perguntas, segundo `feedback-laboratorio.md`) e o **roteiro estendido** (12 passos, ~14 min). **Nenhum dos dois foi ensaiado nem cronometrado por pessoa.** Os tempos são estimativas.

## Roteiro de 4 minutos

**Antes de começar** (fora do tempo): API e interface no ar (comandos em "Preparação", abaixo), `http://localhost:8000/api/health` respondendo, terminal na raiz do projeto com a `.venv` ativa, um segundo terminal em `frontend/`, e [`prototipo/README.md`](prototipo/README.md) ou as capturas de [`capturas/`](capturas/README.md) abertas (plano B). Só dados sintéticos.

| Tempo | Item do professor | O que mostrar e dizer |
|---|---|---|
| 0:00 a 0:30 | 1. Problema e funcionalidade, com o protótipo | Um evento de login isolado não diz nada; o padrão diz. O NightWatch analisa um lote de eventos de autenticação com três regras (força bruta AUTH-001, sucesso após falhas AUTH-002, login fora do horário AUTH-003) e devolve alertas com regra, alvo e os eventos de evidência. Mostrar a captura do Painel ([`capturas/painel/painel-dark-1440-completo.png`](capturas/painel/painel-dark-1440-completo.png)). Frase obrigatória: "um alerta é um indício, não uma acusação" |
| 0:30 a 2:15 | 2. Demonstração rápida | (a) **Painel**: a amostra 04 roda sozinha uma vez pela API real; ler as métricas e o selo de validação de cenário (0:35). (b) **Alertas**: abrir um alerta, ler regra, alvo, motivo e o aviso de possibilidade, que fica no rodapé de cada tela (0:35). (c) **Eventos**: ver os eventos de evidência do alerta (na amostra 01: `E01, E02, E04, E05, E07`) (0:20). (d) **Regras de detecção**: baixar o limiar da AUTH-001 e reexecutar; ou, em vez disso, importar `examples/requests/06_lote_invalido.json` e mostrar a recusa do lote inteiro, com evento e campo (0:25). Se sobrar tempo: Observatório (10 s) |
| 2:15 a 3:00 | 3. Saída dos testes ao vivo | No terminal 1, `python -m pytest -q` (documentado: 5 a 6 s). No terminal 2, **inicie `npm run test` já no começo da demonstração (item 2)** para que termine até aqui; o tempo do Vitest não foi medido. Ler a última linha de cada um. Última verificação no clone limpo (17/12): 208 testes no backend e 1.114 em 67 arquivos no frontend; a saída literal está em [`revisao.md`](revisao.md). Mostre a saída ao vivo, não esta contagem |
| 3:00 a 3:40 | 4. Uma decisão em que a dupla discordou do agente | Escolher **um** item de [`revisao.md`](revisao.md) (seção "Candidatos para a apresentação") que Victória e Roberta confirmem ter sido uma discordância real. Responder: o que o agente propôs, o que vocês fizeram, por quê, e o teste ou commit |
| 3:40 a 4:00 | 5. O que fariam diferente | Escolher entre: escrever o `revisao.md` durante o trabalho, não no fim; manter spec e documentos alinhados com as decisões de escopo desde o início; tratar IPv6 em grafias diferentes; validar com pessoas (acessibilidade, jornadas) o que só foi verificado por automação |

**Perguntas (1 min):** respostas prontas em [`conformidade-academica.md`](conformidade-academica.md) (limitações e decisões pendentes) e na seção Limitações do [`README`](../README.md). Não afirmar que houve validação humana nem verificação em Linux ou macOS.

**Não cabe em 4 minutos** (fica para o estendido): gerador de eventos (`python -m benchmark.gerador ...`), validação de cenário alterando alvos, plano B detalhado.

---

# Roteiro estendido (12 passos)

**Não ensaiado nem cronometrado por pessoa** (roteiro estendido). Os tempos são estimativas (total de cerca de 14 min). Os comandos do backend e do gerador foram verificados; o fluxo na interface foi percorrido só por verificação automatizada em navegador (agentes), não pelas autoras.

## Preparação (antes de começar)

Terminal 1, na raiz do projeto (`roberta-e-victoria`), com a `.venv` ativa:

```powershell
python -m uvicorn backend.main:app
```

Terminal 2:

```powershell
Set-Location frontend
npm run dev        # http://127.0.0.1:5173 ; requer frontend/.env.local (cópia de .env.example)
```

Confirme `http://localhost:8000/api/health` -> `{"status":"ok","version":"0.1.0"}`. Deixe um terceiro terminal na raiz para o passo 10. Tenha `docs/capturas/` aberta (plano B).

## Passos

1. **Contexto e objetivo (1 min).** Dizer: padrões em logs de autenticação são difíceis de ler à mão; o NightWatch gera alertas explicáveis (regra, alvo, evidências) e valida cenários. Dados 100% sintéticos. Frase obrigatória: "um alerta é um indício, não uma acusação" (CONST, princípio 1).
2. **Arquitetura (1 min).** Mostrar o diagrama do `README.md`: API FastAPI (`api -> services -> detection -> models`, uma regra por arquivo) e frontend React/TS separado. Dizer: a detecção é só da API; a interface não reimplementa regras. Citar spec, plano, constituição e TDD no backend.
3. **Demonstração inicial (1,5 min).** Abrir o Painel: "Dados sintéticos de demonstração"; a amostra 04 roda sozinha uma vez pela API real (ADR-FE-19). Mostrar métricas, linha do tempo, selo de validação e o aviso de que alerta é possibilidade. *Dizer que a execução automática é uma decisão de produto pendente de confirmação.*
4. **Importação e amostras (1 min).** Amostras e importação: escolher outra amostra do catálogo (5 oficiais). Se a dupla decidir mostrar a importação, importar `examples/requests/06_lote_invalido.json` e ler a recusa por inteiro (evento e campo). *Dizer que a importação de arquivo próprio é decisão de escopo da Victória de 17/12 (spec, Jornada 5), ainda não vista pelo professor.*
5. **Regras (1 min).** Regras de detecção: padrões (5 falhas/300 s, 5/600 s, 08:00–18:00 America/Sao_Paulo). Mudar o limiar da AUTH-001, reexecutar. Mostrar erro com limiar 1 (a API exige 2 a 100).
6. **Execução (1 min).** Executar pelo cabeçalho: carregando, sucesso. Parar a API e executar de novo: a interface avisa e não inventa resultado (transporte distinto de validação).
7. **Investigação de alerta (1,5 min).** Alertas: lista e detalhe (regra, alvo, motivo); ler o aviso CS-32 (fica no rodapé de cada tela) e explicar que a conclusão é humana.
8. **Evidências (1 min).** Do alerta, abrir os eventos que o sustentam (Eventos); conferir os IDs (na amostra 01: `E01, E02, E04, E05, E07`).
9. **Observatório (1,5 min).** Mostrar as relações entre alertas, eventos, IPs e contas, a legenda e o aviso "não confirma invasões". Ativar `prefers-reduced-motion` se quiser mostrar a variante sem animação. Limitação: cerca de 8 fps com ~11 mil nós.
10. **Gerador (1,5 min).** No terminal 3:
    ```powershell
    python -m benchmark.gerador --eventos 1000 --seed 2026 --saida lotes-locais
    python -m benchmark.executar --url http://localhost:8000
    ```
    Mostrar `sinteticos_01000.json` e `.esperado.json`. Importar o lote na interface (passo 4) e comparar a contagem de alertas (1.000 eventos -> 12 alertas na seed 2026). Em "IPs distintos" do Painel, a interface conta endereços reais mesmo quando o gerador escreve o mesmo IPv6 de formas diferentes (identidade canônica no cliente, ADR-FE-21); o valor do evento continua como foi escrito. A latência medida pela dupla (10.000 eventos em ~105 ms) é de outra máquina; no Windows de verificação foi 270 a 550 ms, então cite os dois como medições distintas.
11. **Validação de cenário (1 min).** Amostra 04 (`expected_targets`): aba de validação no Painel; mostrar passou. Alterar um alvo para mostrar `missing` e `unexpected`; lista vazia falha.
12. **Testes e limitações (1,5 min).** `python -m pytest -q` e `npm run test` (clone limpo de 17/12: 208 no backend e 1.114 em 67 arquivos no frontend; saída em `revisao.md`); `npm run lint`, `typecheck`, `build`. Limitações: limiares didáticos, NAT, ataque distribuído, AUTH-003 com política única, IPv4-mapeado exibido na forma do Python 3.13, nada persistido, sem CI, validação humana pendente.

## Plano B (API fora do ar)

- Mostrar que a interface trata a falha: aviso, nada inventado (também serve como passo 6).
- Reiniciar a API (terminal 1). Se não voltar, mostrar `docs/capturas/` (Painel, Alertas, Eventos, Regras, Observatório) e `examples/responses/` como evidência estática, e rodar `python -m pytest` (não depende de servidor).
- Se o frontend falhar (porta 5173 ocupada: a porta é estrita), liberar a porta ou usar as capturas.
- Se o gerador falhar, usar `benchmark/amostras/sinteticos_01000.json` (versionado).
