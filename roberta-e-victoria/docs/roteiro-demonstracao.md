# Roteiro de demonstração (12 passos)

**Não ensaiado nem cronometrado por pessoa.** Os tempos são estimativas (total de cerca de 14 min). Os comandos do backend e do gerador foram verificados; o fluxo na interface não foi percorrido pelas autoras.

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
4. **Importação e amostras (1 min).** Amostras e importação: escolher outra amostra do catálogo (5 oficiais). Se a dupla decidir mostrar a importação, importar `examples/requests/06_lote_invalido.json` e ler a recusa por inteiro (evento e campo). *Dizer que importar arquivo próprio diverge da spec (decisão pendente).*
5. **Regras (1 min).** Regras de detecção: padrões (5 falhas/300 s, 5/600 s, 08:00–18:00 America/Sao_Paulo). Mudar o limiar da AUTH-001, reexecutar. Mostrar erro com limiar 1 (a API exige 2 a 100).
6. **Execução (1 min).** Executar pelo cabeçalho: carregando, sucesso. Parar a API e executar de novo: a interface avisa e não inventa resultado (transporte distinto de validação).
7. **Investigação de alerta (1,5 min).** Alertas: lista e detalhe (regra, alvo, motivo); ler o aviso CS-32 e explicar que a conclusão é humana.
8. **Evidências (1 min).** Do alerta, abrir os eventos que o sustentam (Eventos); conferir os IDs (na amostra 01: `E01, E02, E04, E05, E07`).
9. **Observatório (1,5 min).** Mostrar as relações entre alertas, eventos, IPs e contas, a legenda e o aviso "não confirma invasões". Ativar `prefers-reduced-motion` se quiser mostrar a variante sem animação. Limitação: cerca de 8 fps com ~11 mil nós.
10. **Gerador (1,5 min).** No terminal 3:
    ```powershell
    python -m benchmark.gerador --eventos 1000 --seed 2026 --saida lotes-locais
    python -m benchmark.executar --url http://localhost:8000
    ```
    Mostrar `sinteticos_01000.json` e `.esperado.json`. Importar o lote na interface (passo 4) e comparar a contagem de alertas (1.000 eventos -> 12 alertas na seed 2026). A latência medida pela dupla (10.000 eventos em ~105 ms) é de outra máquina; no Windows de verificação foi 270 a 550 ms, então cite os dois como medições distintas.
11. **Validação de cenário (1 min).** Amostra 04 (`expected_targets`): aba de validação no Painel; mostrar passou. Alterar um alvo para mostrar `missing` e `unexpected`; lista vazia falha.
12. **Testes e limitações (1,5 min).** `python -m pytest` (208) e `npm run test` (1.029 em 65 arquivos); `npm run lint`, `typecheck`, `build`. Limitações: limiares didáticos, NAT, ataque distribuído, AUTH-003 com política única, IPv6 em grafias mistas (nós duplicados), nada persistido, sem CI, validação humana pendente.

## Plano B (API fora do ar)

- Mostrar que a interface trata a falha: aviso, nada inventado (também serve como passo 6).
- Reiniciar a API (terminal 1). Se não voltar, mostrar `docs/capturas/` (Painel, Alertas, Eventos, Regras, Observatório) e `examples/responses/` como evidência estática, e rodar `python -m pytest` (não depende de servidor).
- Se o frontend falhar (porta 5173 ocupada: a porta é estrita), liberar a porta ou usar as capturas.
- Se o gerador falhar, usar `benchmark/amostras/sinteticos_01000.json` (versionado).
