# NightWatch Detection Lab · Frontend

A tela desta etapa valida a fundação React, TypeScript, Vite, Tailwind, shadcn/ui, Lucide e Motion. Os tokens claro e escuro usam valores neutros provisórios. O botão shadcn/ui é mantido como código-fonte em `src/components/ui/`, com configuração do gerador em `components.json`. [Arquitetura do projeto](../docs/architecture.md)

## Executar localmente

Use Node.js 24.19.0 e npm 11.17.0. No PowerShell, a partir da raiz do repositório:

```powershell
Set-Location roberta-e-victoria/frontend
npm ci
npm run dev
```

Acesse `http://127.0.0.1:5173`. A porta 5173 é estrita para manter a origem de desenvolvimento previsível.

Para preparar a configuração local da integração futura, copie `.env.example` para `.env.local`. A configuração de exemplo aponta para `http://127.0.0.1:8000`. Variáveis `VITE_*` são públicas e podem aparecer no código entregue ao navegador. Reserve-as a valores públicos. A tela desta etapa funciona de forma independente da API.

## Scripts

| Comando                | Finalidade                                           |
| ---------------------- | ---------------------------------------------------- |
| `npm run dev`          | Servidor de desenvolvimento                          |
| `npm run build`        | Verificação TypeScript e empacotamento para produção |
| `npm run preview`      | Visualização local do build após executar `build`    |
| `npm run lint`         | ESLint sem avisos                                    |
| `npm run typecheck`    | Verificação TypeScript, sem emitir arquivos          |
| `npm run format`       | Aplicar Prettier                                     |
| `npm run format:check` | Conferir a formatação                                |
| `npm run test`         | Executar os testes uma vez                           |
| `npm run test:watch`   | Acompanhar alterações e executar testes              |
