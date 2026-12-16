# NightWatch · Marca e Design System

O [manual de identidade visual v1.0](NightWatch-manual-de-identidade-visual.pdf) é a referência normativa da marca. [Color Foundations v0.1](NIGHTWATCH_COLOR_FOUNDATIONS.md) documenta a baseline cromática e o status das propostas. O PDF de demonstração da Etapa 02.1 permanece no acervo como referência histórica. As escolhas de tipografia de interface, pesos e densidade seguem o processo de revisão do Design System.

## Acervo e destinos

Os caminhos de origem abaixo são relativos a `NightWatch-Knowledge-Base-v2.zip`. As cópias preservam nomes e bytes dos originais. O prefixo `marca-oficial/` corresponde a `03-identidade-visual/assets/marca-oficial/`.

| Origem | Destino | Conteúdo |
| --- | --- | --- |
| `03-identidade-visual/` | [`docs/brand/`](.) | Manual oficial v1.0. |
| `04-design-system/` | [`docs/brand/`](.) | Color Foundations e [catálogo JSON](nightwatch-colors-v0.1.json) da baseline. |
| `04-design-system/` | [`frontend/src/styles/tokens/`](../../frontend/src/styles/tokens/) | `nightwatch-colors-v0.1.css` e `nightwatch-shadcn-v0.1.css`, prontos para revisão antes de serem importados. |
| `marca-oficial/02-assinatura-horizontal/svg/compacta/` (`-claro` e `-escuro`), `marca-oficial/02-assinatura-horizontal/svg/principal/` (apenas `-escuro`, em uso no cabeçalho global com 34 px de desenho; exceção em DS Essencial v0.2, seção 9, item 14) e `marca-oficial/01-simbolo/svg/essencial/` (`-claro` e `-escuro`) | [`frontend/src/assets/brand/`](../../frontend/src/assets/brand/) | Assinatura horizontal principal (só escuro), compacta e símbolo essencial. O App Shell usa as três versões `-escuro`; os `-claro` ficam disponíveis. |
| `03-identidade-visual/assets/universo-visual/03-estrelas/` | [`estrela-destaque.svg`](../../frontend/src/assets/illustrations/estrela-destaque.svg) | Estrela avulsa de quatro pontas com `currentColor`, para o marcador ativo da navegação e o destaque de evidências. |
| `03-identidade-visual/assets/universo-visual/02-trajetorias/orbitas-operacional-escuro.svg` | [`orbitas-operacional-escuro.svg`](../../frontend/src/assets/illustrations/orbitas-operacional-escuro.svg) | Órbitas operacionais (cópia sem alterações, idêntica byte a byte), composição discreta da região inferior da sidebar expandida (DS Essencial v0.2, seção 9, item 17). |
| `marca-oficial/05-aplicacoes/favicon/` | [`frontend/public/`](../../frontend/public/) | SVG adaptativo, SVGs fixos claro e escuro, ICO, PNGs de 16, 32 e 48 px, Apple Touch de 180 px e ícones de 192 e 512 px. |
| `marca-oficial/06-fonte/` | [`docs/brand/licenses/`](licenses/) | OFL da Space Grotesk, idêntica à licença da distribuição Fontsource 5.3.1. |

Use SVGs de marca `-claro` em **fundos claros** e `-escuro` em **fundos escuros**, conforme o fundo da superfície. A sidebar escura prevista na baseline usa a variante `-escuro` nos dois temas. O `favicon.svg` adaptativo segue `prefers-color-scheme` do navegador. As variantes fixas usam a mesma convenção de fundos da marca.

## Fontes para hospedagem local

Os arquivos em [`frontend/src/assets/fonts/`](../../frontend/src/assets/fonts/) vieram do manifesto embutido no HTML `NightWatch · Laboratório do Design System - Etapa 02.1 · Refinamento e comparação tipográfica.html`, localizado em Downloads. O SHA-256 do HTML é `69a9f6c66c06872b6fa343de06ae8f0ce2a3dafc2e43f23e0323a3baddcc7fec`. Os WOFF2 foram extraídos sem conversão e conferidos byte a byte com `package/files/` nos pacotes `@fontsource-variable` 5.3.1. Os textos SIL Open Font License 1.1 foram conferidos com `package/LICENSE` dos mesmos pacotes.

| Família | WOFF2 original | Peso variável declarado no laboratório | Licença |
| --- | --- | --- | --- |
| Space Grotesk | `space-grotesk-latin-wght-normal.woff2` | 300–700 | [OFL](licenses/OFL-Space-Grotesk.txt) |
| IBM Plex Sans | `ibm-plex-sans-latin-wght-normal.woff2` | 100–700 | [OFL](licenses/fontsource-5.3.1/OFL-IBM-Plex-Sans.txt) |
| JetBrains Mono | `jetbrains-mono-latin-wght-normal.woff2` | 100–800 | [OFL](licenses/fontsource-5.3.1/OFL-JetBrains-Mono.txt) |

Pacotes de origem verificados no registro npm. [Space Grotesk](https://registry.npmjs.org/@fontsource-variable/space-grotesk/-/space-grotesk-5.3.1.tgz) · [IBM Plex Sans](https://registry.npmjs.org/@fontsource-variable/ibm-plex-sans/-/ibm-plex-sans-5.3.1.tgz) · [JetBrains Mono](https://registry.npmjs.org/@fontsource-variable/jetbrains-mono/-/jetbrains-mono-5.3.1.tgz)

## Integração pendente

O lote de recursos foi aprovado. A ativação das fontes com `@font-face`, a referência aos favicons no HTML e a integração dos tokens ficam para a implementação visual. A integração deve conciliar o seletor `.dark` dos arquivos de origem com o `data-theme` atual e resolver a diferença de significado de `--accent` entre a baseline e a ponte shadcn/ui.
