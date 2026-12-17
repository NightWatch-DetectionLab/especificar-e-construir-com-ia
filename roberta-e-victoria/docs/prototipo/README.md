# Protótipo da tela

> **Rascunho a confirmar por Victória e Roberta.** O feedback do laboratório pede um protótipo simples da tela em `docs/prototipo/` (entregável 3). Esta pasta não tem um protótipo desenhado antes do código: reúne as **capturas da tela implementada** (Edge headless, amostra oficial 04, dados sintéticos, 16/12/2026), que cumprem o papel de protótipo visual. São verificação técnica, não validação humana. Nenhuma imagem foi copiada: os links apontam para [`../capturas/`](../capturas/README.md).

## Problema e tela

Quem investiga logs de autenticação precisa ver, num lugar só, quais padrões suspeitos apareceram, por quê (regra, alvo) e quais eventos os sustentam. A tela principal segue o fluxo do PRD e da spec: escolher uma amostra (ou importar JSON), configurar as regras, executar a análise e inspecionar o resultado, com os estados inicial, carregando, erro, resultado e validação de cenário.

## Capturas por estado

| Estado | Claro | Escuro |
|---|---|---|
| Resultado: Painel (métricas, linha do tempo, volume por regra, selo de validação) | [1440 px](../capturas/painel/painel-light-1440-completo.png), [520 px](../capturas/painel/painel-light-520-completo.png) | [1440 px](../capturas/painel/painel-dark-1440-completo.png), [520 px](../capturas/painel/painel-dark-520-completo.png) |
| Alertas (lista e detalhe) | [1440 px](../capturas/alerts-light-1440.png) | [1440 px](../capturas/alerts-dark-1440.png) |
| Evidências: Eventos | [1440 px](../capturas/events-light-1440.png) | [1440 px](../capturas/events-dark-1440.png), [520 px](../capturas/events-dark-520.png) |
| Configuração: Regras de detecção | [1440 px](../capturas/rules-light-1440.png) | [1440 px](../capturas/rules-dark-1440.png) |
| Estado inicial: Amostras e importação | [1440 px](../capturas/samples-light-1440.png) | [1440 px](../capturas/samples-dark-1440.png) |
| Observatório | [abrir](../capturas/observatorio/obs-abrir-light.png), [seleção](../capturas/observatorio/obs-selecao-light.png), [filtros](../capturas/observatorio/obs-filtros-light.png) | [abrir](../capturas/observatorio/obs-abrir-dark.png), [seleção](../capturas/observatorio/obs-selecao-dark.png), [filtros](../capturas/observatorio/obs-filtros-dark.png), [1366×768](../capturas/observatorio/obs-1366-dark.png) |
| Telas estreitas (320 e 375 px) | [pasta](../capturas/pequenas/README.md) | idem |

## Contratos que a tela consome

Exemplos reais de requisição e resposta em [`../../examples/`](../../examples/) (inclui sem alertas, lote inválido e limites) e o contrato em [`../api.md`](../api.md).

## Lacunas (não foram criadas capturas)

- Estados **de erro da API** (422 e API indisponível) e **sem alertas** (amostra 05) não têm captura versionada.
- Nenhuma captura mostra o aviso "possível comportamento suspeito" (CS-32) nem a validação de cenário divergente.
- Se a dupla preferir um protótipo anterior ao código (wireframe), ele ainda precisa ser feito; o PRD cita o wireframe do Conceito Inicial v0.1, que não está neste repositório.
