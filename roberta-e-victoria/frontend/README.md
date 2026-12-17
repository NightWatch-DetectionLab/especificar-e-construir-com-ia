# NightWatch Detection Lab · Frontend

Interface React, TypeScript, Vite, Tailwind, shadcn/ui, Lucide e Motion que consome a API de detecção do backend (`GET /api/health`, `POST /api/analyze`). Tem seis visões: Painel, Alertas, Eventos, Observatório, Amostras e importação e Regras de detecção. A detecção é feita pela API; a interface importa e valida a forma do lote, envia, e apresenta métricas, alertas, evidências e validação de cenário. Lotes, resultados e evidências ficam só em memória. O botão shadcn/ui e os demais primitivos ficam como código-fonte em `src/components/ui/`, com configuração do gerador em `components.json`. [Arquitetura do projeto](../docs/architecture.md) · [README do projeto](../README.md)

## Executar localmente

Use Node.js 24.19.0 e npm 11.17.0. No PowerShell, a partir da raiz do repositório:

```powershell
Set-Location roberta-e-victoria/frontend
npm ci
npm run dev
```

Acesse `http://127.0.0.1:5173`. A porta 5173 é estrita para manter a origem de desenvolvimento previsível.

Copie `.env.example` para `.env.local` (`Copy-Item .env.example .env.local`): ele define `VITE_API_BASE_URL=http://127.0.0.1:8000`. Sem essa variável o cliente HTTP não tem URL base e a interface avisa `Configure VITE_API_BASE_URL`. Variáveis `VITE_*` são públicas e podem aparecer no código entregue ao navegador. Reserve-as a valores públicos.

Para usar a interface, suba a API antes (na raiz do projeto: `python -m uvicorn backend.main:app`; ver o [README do projeto](../README.md)). Ao abrir, o Painel executa uma vez a amostra oficial 04 pela API real (ADR-FE-19). Com a API parada, a interface avisa e não inventa resultados; os testes automatizados (`npm run test`) não dependem da API. O backend aceita por padrão as origens das portas 5173 (`npm run dev`) e 4173 (`npm run preview`), em `localhost` e `127.0.0.1` (`NIGHTWATCH_CORS_ORIGINS`).

## Scripts

| Comando                | Finalidade                                           |
| ---------------------- | ---------------------------------------------------- |
| `npm run dev`          | Servidor de desenvolvimento                          |
| `npm run build`        | Verificação TypeScript e empacotamento para produção |
| `npm run preview`      | Visualização local do build após executar `build`    |
| `npm run lint`         | ESLint sem avisos                                    |
| `npm run typecheck`    | Verificação TypeScript, sem emitir arquivos          |
| `npm run format`       | Aplicar Prettier (`--end-of-line auto`)              |
| `npm run format:check` | Conferir a formatação (`--end-of-line auto`)         |
| `npm run test`         | Executar os testes uma vez                           |
| `npm run test:watch`   | Acompanhar alterações e executar testes              |

`format` e `format:check` usam `--end-of-line auto` para respeitar o fim de linha de cada arquivo: em um checkout com CRLF (Windows com `autocrlf=true`) a verificação passa sem reformatar nada, e em LF também. O `.gitattributes` não foi alterado.

As amostras estão descritas em [`SAMPLES.md`](SAMPLES.md). A contagem de testes da última verificação está em [`../docs/revisao.md`](../docs/revisao.md) (seção Evidência).
