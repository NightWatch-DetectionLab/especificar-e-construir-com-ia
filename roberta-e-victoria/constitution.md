# Constituição do Projeto NightWatch

| | |
|---|---|
| Projeto | NightWatch — Detector de Atividades Suspeitas |
| Versão | 1.0.0 |
| Data | 15/12/2026 |
| Situação | Proposta, aguardando aprovação da dupla (ver Artigo 6, seção 6.4) |
| Responsáveis | Roberta e Victória |

## Preâmbulo

Esta Constituição define os princípios, as regras e as restrições que toda especificação,
decisão de arquitetura, revisão de código e geração de código do NightWatch DEVE respeitar,
seja o trabalho feito por pessoas ou por agentes de IA.

**Hierarquia dos documentos.** Em caso de conflito, vale esta ordem:

1. `constitution.md` (este documento);
2. `docs/prd.md` e `docs/spec.md` (o quê e por quê);
3. `docs/design.md` e `docs/plano.md` (como);
4. o código e seus comentários.

Um documento de nível inferior que contrarie um de nível superior está errado e DEVE ser
corrigido. Se a regra superior é que precisa mudar, a mudança segue o Processo de Emenda
(Artigo 6, seção 6.4).

**Termos normativos**, no estilo da RFC 2119:

| Termo | Significado |
|---|---|
| **DEVE** / **NÃO DEVE** | Obrigatório. Descumprir bloqueia a aprovação da spec ou do código. |
| **PREFERENCIALMENTE** | Recomendado. Desviar exige uma justificativa registrada. |
| **PODE** | Permitido, a critério de quem implementa. |
| `[SUPOSIÇÃO - VALIDAR]` | Premissa adotada provisoriamente; não é regra aprovada. |
| `[PENDENTE]` | Decisão ainda não tomada; nenhuma spec DEVE tratá-la como resolvida. |

---

## Artigo 1: Visão, Escopo e Invariantes do Negócio

### 1.1 Propósito central

O NightWatch é uma aplicação conceitual, inspirada em operações de SOC, que analisa lotes de
eventos de autenticação em JSON e aponta padrões potencialmente suspeitos: força bruta, sucesso
após falhas e login fora do horário. Ele resolve a dificuldade de enxergar esses padrões e de
conferir se uma regra de detecção funciona, quando os registros são lidos à mão. O resultado
esperado é um conjunto de alertas explicáveis, cada um com a regra acionada, o alvo e os eventos
que servem de evidência.

**Público.** Estudantes de segurança, analistas SOC iniciantes e desenvolvedores que mantêm e
evoluem o sistema.

`[SUPOSIÇÃO - VALIDAR]` O projeto tem finalidade acadêmica e demonstrativa. Ele NÃO é uma
solução corporativa de segurança para produção, e roda em ambiente local ou de demonstração.

### 1.2 Regras de detecção do escopo

| Regra | Nome | O que detecta |
|---|---|---|
| AUTH-001 | Possible Brute Force | Falhas de autenticação do mesmo IP concentradas numa janela de tempo |
| AUTH-002 | Success After Failures | Login bem-sucedido após uma sequência de falhas do mesmo IP para a mesma conta |
| AUTH-003 | Out-of-Hours Login | Login bem-sucedido fora do horário permitido pela política |

Os limiares, as janelas, os limites inclusivos e exclusivos e os valores padrão DEVEM ser
definidos nas especificações (hoje, `docs/prd.md` e `docs/spec.md`), e não nesta Constituição.

### 1.3 Não-objetivos (anti-escopo)

Nesta versão, o NightWatch NÃO DEVE:

1. Monitorar eventos em tempo real ou de forma contínua. A análise acontece sob demanda, um
   lote por vez.
2. Integrar-se com SIEM, EDR ou qualquer serviço externo de monitoramento ou segurança.
3. Persistir logs, eventos, alertas ou resultados de análise, seja em banco de dados ou em
   arquivo. Arquivos JSON PODEM existir apenas como **amostras do projeto, somente para
   leitura**.
4. Usar microsserviços, filas, cache distribuído, processamento assíncrono ou qualquer
   infraestrutura que o MVP não exija.
5. Executar ações de resposta, como bloquear IPs ou desativar contas.
6. Ter cadastro, login ou controle de acesso de usuários próprios.
7. Aceitar formatos de log diferentes do formato de evento definido no Artigo 1, seção 1.5.
8. Oferecer regras além de AUTH-001, AUTH-002 e AUTH-003, ou um editor genérico de regras.
9. Usar IA ou modelos estatísticos para classificar ameaças.
10. Confirmar invasões ou apontar culpados.
11. Receber arquivos de log próprios pela interface: a interface analisa somente as amostras
    do projeto (decisão registrada em `docs/spec.md`).

### 1.4 Invariantes de domínio

Nenhuma especificação ou implementação PODE violar as regras abaixo.

| ID | Invariante |
|---|---|
| INV-01 | O sistema DEVE validar todos os eventos de um lote antes de executar qualquer regra de detecção. |
| INV-02 | Um lote com qualquer evento inválido ou com identificadores repetidos DEVE ser rejeitado por inteiro. NÃO DEVE haver análise parcial, e nenhuma regra DEVE ser executada sobre ele. |
| INV-03 | O sistema DEVE normalizar todos os horários para UTC e ordenar os eventos cronologicamente, com um critério de desempate determinístico, antes de qualquer análise que dependa de sequência temporal. |
| INV-04 | O resultado de uma análise NÃO DEVE depender da ordem de chegada dos eventos nem do fuso em que cada horário foi informado. |
| INV-05 | Os mesmos eventos com os mesmos parâmetros DEVEM produzir os mesmos alertas, na mesma ordem. |
| INV-06 | A AUTH-001 DEVE contar somente eventos `failure` e DEVE contar individualmente por endereço IP. Falhas de IPs diferentes NÃO DEVEM ser somadas. |
| INV-07 | A AUTH-002 DEVE correlacionar falhas e sucesso pelo mesmo endereço IP **e** pela mesma conta. Eventos de outro IP ou de outra conta NÃO DEVEM contar para a sequência nem encerrá-la. |
| INV-08 | A AUTH-003 DEVE considerar somente eventos `success` e DEVE avaliar o horário no fuso configurado na política, e não no fuso em que o evento foi registrado. |
| INV-09 | Todo alerta DEVE identificar a regra que o gerou e listar os identificadores dos eventos que servem de evidência. |
| INV-10 | Nenhum alerta DEVE ser emitido sem uma condição de detecção satisfeita e sem evidências que a sustentem. |
| INV-11 | O sistema DEVE apresentar os alertas como indício de um **possível** comportamento suspeito, nunca como invasão confirmada. |
| INV-12 | As regras de detecção NÃO DEVEM depender da camada HTTP: DEVEM poder ser executadas e testadas sem a API. |
| INV-13 | A análise DEVE ocorrer sob demanda, em memória, e o lote DEVE ser descartado ao fim da análise. |

### 1.5 Formato do evento

Todo evento DEVE ter exatamente estes campos:

| Campo | Significado | Regra |
|---|---|---|
| `id` | Identificador do evento | Único dentro do lote |
| `timestamp` | Data e hora da ocorrência | ISO 8601 com fuso horário obrigatório |
| `source_ip` | Endereço IP de origem | IPv4 ou IPv6 válido |
| `username` | Conta usada na tentativa | Texto não vazio |
| `status` | Resultado da autenticação | `success` ou `failure` |

```json
{
  "id": "E01",
  "timestamp": "2026-12-09T14:00:00Z",
  "source_ip": "192.0.2.45",
  "username": "usuario1",
  "status": "failure"
}
```

Mudar este formato (acrescentar, remover ou renomear campos, ou aceitar novos valores de
`status`) exige emenda.

### 1.6 Comportamentos definidos nas especificações

Os pontos abaixo já foram decididos no PRD e na spec. Eles valem como requisitos dessas
especificações, mas NÃO são invariantes desta Constituição, e por isso PODEM mudar sem emenda,
desde que a spec seja atualizada:

- os limites inclusivos e exclusivos das janelas da AUTH-001 e da AUTH-002;
- como a sequência da AUTH-002 é encerrada e reiniciada;
- os limites inclusivo e exclusivo do horário da AUTH-003 e a recusa de intervalos que
  atravessam a meia-noite;
- os valores padrão e os limites dos parâmetros das regras;
- o limite de tamanho e de quantidade de eventos de um lote.

---

## Artigo 2: Princípios Arquiteturais e de Design

### 2.1 Princípios

**P1 — Simplicidade operacional acima de complexidade prematura.**
O sistema DEVE processar cada lote em memória, num único processo, sem infraestrutura
auxiliar.
- *Benefícios:* roda com um comando, é fácil de demonstrar e não há estado para corromper.
- *Custos:* o tamanho do lote fica limitado pela memória, não há histórico de análises e não
  há escala horizontal.

**P2 — Separação de responsabilidades.**
API, modelos, validação, normalização, detecção e apresentação dos alertas DEVEM ficar em
componentes distintos.
- *Benefícios:* cada parte pode ser testada e revisada isoladamente, e uma mudança na API não
  atinge as regras.
- *Custos:* há mais arquivos, e um mesmo dado aparece com dois formatos: o do contrato da API e
  o modelo interno.

**P3 — Independência das regras.**
Cada regra DEVE ficar num módulo próprio, com a mesma assinatura, recebendo eventos já
normalizados e devolvendo alertas, sem conhecer HTTP nem as outras regras.
- *Benefícios:* testes rápidos, de milissegundos, e uma regra nova não afeta as existentes.
- *Custos:* não há compartilhamento de estado entre regras. Uma detecção que dependa de duas
  regras ao mesmo tempo exigiria uma nova spec e uma nova regra.

**P4 — Determinismo e reprodutibilidade.**
O resultado DEVE depender apenas dos eventos e dos parâmetros: não pode depender de relógio do
servidor, de aleatoriedade nem da ordem de chegada.
- *Benefícios:* testes estáveis, resultados que podem ser comparados entre execuções e
  validação de cenário confiável.
- *Custos:* exige ordenação explícita, desempate definido e ordenação dos próprios alertas.

**P5 — Qualidade e testabilidade acima de velocidade de implementação.**
Nenhuma mudança de comportamento PODE ser integrada sem teste que a comprove.
PREFERENCIALMENTE o teste é escrito antes do código (TDD).
- *Benefícios:* regressões aparecem cedo, e a suíte vira a evidência de entrega.
- *Custos:* cada mudança leva mais tempo, e os testes também precisam ser revisados.

**P6 — Evidência e rastreabilidade dos alertas.**
Todo alerta DEVE explicar por que existe: regra, alvo, motivo em linguagem clara e
identificadores das evidências.
- *Benefícios:* o usuário consegue conferir o alerta nos eventos originais, e os testes podem
  verificar evidências exatas.
- *Custos:* as regras precisam guardar as evidências e montar mensagens, o que vai além de
  apenas contar.

### 2.2 Padrão arquitetural: monólito modular

O backend DEVE ser um único serviço Python, organizado em camadas com dependências num só
sentido:

```
api  ──►  services  ──►  detection  ──►  models
 │            │                             ▲
 └────────────┴─────────────────────────────┘
```

| Camada | Responsabilidade | NÃO DEVE |
|---|---|---|
| `api` | Receber requisições, aplicar limites de entrada, devolver respostas e erros padronizados. | Conter regra de negócio. |
| `services` | Validar o lote, normalizar, orquestrar a análise, montar resultados e validar cenários. | Conhecer detalhes de HTTP. |
| `detection` | Motor e regras de detecção. | Importar `api` ou `services`. |
| `models` | Contrato de entrada e saída, eventos e alertas internos, parâmetros das regras. | Importar as camadas acima. |

A interface (frontend) é um cliente separado que consome a API. Ela NÃO DEVE conter regra de
negócio: validação de domínio e detecção acontecem somente no backend, que é a fonte da verdade.

Microsserviços, filas e arquiteturas distribuídas NÃO DEVEM ser adotados sem uma necessidade
concreta aprovada por emenda.

---

## Artigo 3: Stack Tecnológica e Dependências

### 3.1 Tecnologias

| Tecnologia | Papel | Situação |
|---|---|---|
| Python 3.11 ou superior | Linguagem do backend | Definida |
| FastAPI | Camada HTTP e API REST | Definida |
| Uvicorn | Servidor que executa a API | Definida |
| Pydantic | Validação do contrato de entrada e saída e dos parâmetros das regras | Definida |
| pydantic-settings | Configuração por variáveis de ambiente | Definida |
| `datetime` e `zoneinfo` (biblioteca padrão) + pacote `tzdata` | Datas, horários e fusos; o `tzdata` fornece a base de fusos no Windows | Definida |
| `json`, `ipaddress`, `collections` (biblioteca padrão) | Leitura de JSON, validação de IPs e janelas deslizantes | Definida |
| JSON | Formato dos lotes de eventos, das respostas e das amostras | Definida |
| pytest | Testes automatizados | Definida |
| httpx2 | Cliente HTTP usado pelo `TestClient` nos testes de API | Definida |
| Ruff | Lint e formatação | Definida |
| React + TypeScript + Vite | Interface, consumindo a API | Definida no PRD; fora da responsabilidade do backend |
| GitHub Actions | Integração contínua com Ruff e pytest | `[PENDENTE]` depende de autorização para mexer fora da pasta da dupla |

As versões DEVEM ser fixadas em `requirements.txt` (execução) e `requirements-dev.txt`
(desenvolvimento).

### 3.2 Política de novas dependências

1. Uma dependência NÃO DEVE ser adicionada por conveniência quando a funcionalidade puder ser
   feita adequadamente com a biblioteca padrão ou com as tecnologias da seção 3.1.
2. Toda proposta de dependência nova DEVE registrar, em `docs/design.md` ou na spec da
   funcionalidade:
   - a necessidade que justifica a inclusão;
   - o benefício técnico esperado;
   - as alternativas consideradas, incluindo não usar dependência nenhuma;
   - o impacto na manutenção e na complexidade (tamanho, dependências transitivas, frequência
     de atualização);
   - a compatibilidade com o escopo do MVP e com o anti-escopo (Artigo 1, seção 1.3).
3. Uma dependência que introduza serviço externo, banco de dados ou persistência é proibida
   pelo anti-escopo e só PODE entrar por emenda.
4. A inclusão DEVE ser aprovada pelas duas responsáveis antes do merge.
5. Dependências só de desenvolvimento (testes e lint) seguem a mesma política e ficam em
   `requirements-dev.txt`.

---

## Artigo 4: Padrões de Código, Qualidade e Testes

### 4.1 Organização dos diretórios

```
backend/
├── main.py              # cria a aplicação, middlewares e tratamento de erros
├── config.py            # limites e configuração por ambiente
├── api/                 # rotas, erros padronizados, middlewares
├── models/              # schemas (contrato), event, alert, parâmetros das regras
├── services/            # validator, normalizer, alert_service, scenario, analysis
└── detection/           # engine, auth_001, auth_002, auth_003, utilitários comuns
tests/                   # test_<componente>.py e test_auth_00N.py
docs/                    # prd, spec, design, plano, api, decisões, revisão
```

A estrutura PODE ser ajustada, desde que a separação de camadas do Artigo 2, seção 2.2, seja
mantida.

### 4.2 Nomenclatura

- Arquivos e módulos: `snake_case.py`. As regras DEVEM se chamar `auth_NNN.py`, com o
  número da regra.
- Classes: `PascalCase`. Funções e variáveis: `snake_case`. Constantes: `UPPER_SNAKE_CASE`.
- Identificadores de código PREFERENCIALMENTE em inglês. Mensagens para o usuário, docstrings
  e documentação, em português.
- Cada módulo de regra DEVE expor `RULE_ID`, `RULE_NAME` e
  `detect(events, params) -> list[Alert]`, e DEVE ser registrado no motor.
- Testes DEVEM ter nomes que descrevam o comportamento esperado, e PREFERENCIALMENTE citar no
  docstring o critério da spec que cobrem.

### 4.3 Tipos e modelagem

- Toda função pública DEVE ter type hints nos parâmetros e no retorno.
- O Pydantic DEVE ser usado nas fronteiras: contrato da API e parâmetros das regras.
- Modelos de entrada DEVEM recusar campos extras.
- Dentro do motor, eventos e alertas DEVEM ser objetos imutáveis, independentes do contrato
  HTTP.
- Limites de parâmetros DEVEM ser definidos num único lugar e reaproveitados.
- Parâmetros numéricos NÃO DEVEM ser convertidos silenciosamente de outros tipos (por exemplo,
  de texto para número).

### 4.4 Tratamento de erros

- Erros de validação DEVEM indicar, quando possível, o evento (posição e `id`), o campo e o
  motivo, em português.
- A API DEVE usar um formato único de erro para todas as respostas de falha.
  `[SUPOSIÇÃO - VALIDAR]` O formato adotado é `{"error": {"code", "message", "details"}}`.
- Exceções inesperadas DEVEM ser registradas no servidor e devolvidas ao cliente com uma
  mensagem genérica, sem stack trace, caminhos de arquivo ou mensagem interna da exceção.
- O código NÃO DEVE usar `except` genérico para esconder erros dentro do domínio. A captura
  genérica só PODE existir na fronteira da API, para produzir a resposta padronizada.

### 4.5 Respostas da API

- Respostas de sucesso de uma mesma rota DEVEM ter sempre a mesma estrutura, inclusive quando
  não há alertas.
- Datas de saída DEVEM estar em UTC.
- O contrato DEVE estar documentado (`docs/api.md`) e coberto por testes. Mudar o contrato exige
  atualizar os dois no mesmo commit.

### 4.6 Documentação no código

- Todo módulo de regra DEVE ter um docstring com a semântica adotada: o que conta, como a
  janela é medida, quando a sequência termina e quantos alertas são emitidos.
- Comentários PODEM ser usados só onde a lógica não é óbvia. NÃO DEVEM repetir o que o código
  já diz.

### 4.7 Qualidade automática

Antes de qualquer merge, DEVEM passar:
- `ruff check` e `ruff format --check`;
- a suíte completa do pytest.

### 4.8 Estratégia de testes

**Definição de pronto.** Uma funcionalidade só está concluída quando:

1. cada critério de aceite da spec tem pelo menos um teste automatizado que o verifica;
2. os testes falham quando o comportamento está errado (PREFERENCIALMENTE, o teste foi visto
   falhando antes da implementação);
3. a suíte inteira passa;
4. nenhum teste existente foi afrouxado ou apagado para passar, exceto por mudança de requisito
   registrada na spec.

**Níveis obrigatórios.**
- Testes unitários: validação, normalização e cada regra de detecção, isoladamente.
- Testes de integração: motor com as três regras, fluxo completo de análise sem HTTP e rotas da
  API.
- Testes de erro: cada tipo de entrada inválida e cada código de erro da API.
- Testes de regressão: a suíte inteira roda a cada mudança. Uma mudança numa regra NÃO DEVE
  quebrar testes de outra.

**Casos de borda obrigatórios.**
- quantidade de falhas exatamente no limiar e um abaixo dele;
- eventos exatamente no limite da janela e logo depois dele;
- eventos distribuídos entre IPs diferentes e entre contas diferentes;
- eventos fora de ordem cronológica;
- horários equivalentes em fusos diferentes;
- sequências de falhas seguidas de sucesso, inclusive com eventos de outros pares no meio;
- horários dentro, fora e exatamente nos limites da política da AUTH-003;
- dados inválidos, identificadores repetidos e lote vazio.

**Dados de teste.** Os testes DEVEM usar dados sintéticos: IPs das faixas reservadas para
documentação (`192.0.2.0/24`, `198.51.100.0/24`, `203.0.113.0/24` e `2001:db8::/32`) e contas
fictícias. Os testes DEVEM ser independentes entre si e reproduzíveis.

**Cobertura.** `[SUPOSIÇÃO - VALIDAR]` A meta é de pelo menos 80% de cobertura de linhas em
`models/`, `services/` e `detection/`. A cobertura NÃO substitui a qualidade dos testes:
verificar que os testes falham com defeitos introduzidos de propósito vale mais que o
percentual. `[PENDENTE]` Medir cobertura exige uma ferramenta (por exemplo, `pytest-cov`) que
não está na stack aprovada e precisa passar pela Política de Novas Dependências.

**Interface.** Testes de ponta a ponta da interface NÃO DEVEM ser exigência do backend. A
interface é verificada pelo roteiro de jornadas da spec.

---

## Artigo 5: Segurança, Privacidade e Dados

### 5.1 Entrada de dados

- Todo dado recebido DEVE ser validado no servidor antes de uso, inclusive quando vier da
  própria interface do projeto.
- O sistema DEVE limitar o tamanho do corpo da requisição e a quantidade de eventos por lote, e
  DEVE recusar corpos grandes demais antes de interpretar o JSON.
- JSON malformado DEVE ser recusado com erro claro, sem derrubar o processo.
- O sistema NÃO DEVE usar `eval`, `exec`, desserialização dinâmica (como `pickle`) ou
  construção de caminhos de arquivo a partir de dados recebidos.
- Nomes de fuso horário DEVEM ser validados contra a lista oficial de fusos, e não pela simples
  tentativa de abrir o arquivo do fuso.

### 5.2 Dados pessoais

Endereços IP e nomes de conta PODEM constituir dados pessoais no contexto de logs de
autenticação. Por isso:

- os logs da aplicação NÃO DEVEM registrar IPs, contas, identificadores de eventos nem o corpo
  das requisições. Eles PODEM registrar quantidades, durações, códigos de status e um
  identificador da requisição;
- mensagens de erro DEVEM citar a posição, o `id` e o campo do evento, sem repetir o evento
  inteiro;
- o sistema DEVE processar somente os campos necessários às regras;
- logs, eventos e alertas NÃO DEVEM ser persistidos (Artigo 1, seção 1.3);
- testes, exemplos e amostras DEVEM usar somente dados sintéticos (Artigo 4, seção 4.8). Logs
  reais NÃO DEVEM ser versionados no repositório;
- senhas, tokens e segredos NÃO DEVEM fazer parte do formato de evento nem ser registrados em
  lugar nenhum. Arquivos `.env` NÃO DEVEM ser versionados.

### 5.3 Exposição da API

- Respostas de erro NÃO DEVEM expor stack traces, caminhos de arquivo, versões de bibliotecas
  ou mensagens internas de exceção.
- O CORS DEVE ser restrito às origens configuradas da interface.
- A interface DEVE exibir dados vindos dos eventos somente como texto, nunca como HTML
  interpretado.

### 5.4 Premissas de ambiente

- `[SUPOSIÇÃO - VALIDAR]` A aplicação roda em ambiente local ou controlado de demonstração.
- Não há cadastro, autenticação ou autorização de usuários nesta versão (Artigo 1, seção 1.3).
- Nenhum dado é compartilhado com serviços externos.

### 5.5 Requisitos futuros (não aplicáveis ao MVP)

Se o NightWatch for implantado fora de um ambiente controlado, uma emenda DEVE avaliar, no
mínimo: autenticação de quem chama a API, HTTPS, limite de requisições por cliente e política de
retenção de dados. Esses itens NÃO são exigidos nesta versão.

---

## Artigo 6: Governança de Especificações

### 6.1 Fluxo de trabalho

Toda funcionalidade nova ou mudança de comportamento DEVE seguir, nesta ordem:

1. **Especificação** (`docs/spec.md` ou uma spec própria em `docs/`), aprovada segundo a seção 6.3;
2. **Plano técnico** com tarefas pequenas, cada uma com arquivos, teste que falha antes,
   verificação e mensagem de commit (`docs/plano.md`);
3. **Implementação orientada a testes**, uma tarefa por vez, com commits no padrão Conventional
   Commits;
4. **Revisão**, registrando em `docs/revisao.md` o que foi aceito, corrigido ou rejeitado do
   que foi proposto por agentes de IA;
5. **Atualização da documentação** afetada (spec, design, contrato da API, README).

Código gerado por agente de IA segue as mesmas regras de código escrito por pessoas. Antes de
uma execução autônoma, DEVEM estar definidos: o que significa "pronto", como o agente verifica o
próprio trabalho, quais arquivos e branch ele pode alterar, o que o faz parar e quem aprova o
resultado.

### 6.2 Conteúdo obrigatório de uma spec

Toda spec DEVE conter:

- objetivo e contexto;
- problema que pretende resolver;
- requisitos funcionais;
- requisitos não funcionais relevantes;
- regras de negócio afetadas (AUTH-001, AUTH-002, AUTH-003, validação, normalização);
- contratos de entrada e saída, quando aplicável;
- critérios de aceite verificáveis, no formato Dado/Quando/Então;
- casos de borda e tratamento de erros;
- impactos na arquitetura e nas demais regras;
- estratégia de testes;
- dependências e restrições;
- decisões pendentes e premissas adotadas, marcadas como tal.

Uma spec centrada no usuário (como `docs/spec.md`) PODE deixar contratos e estratégia de testes
para o plano técnico, desde que o plano os cubra antes da implementação.

### 6.3 Critérios de aprovação de uma spec

Uma spec só está aprovada quando:

1. está alinhada ao propósito do Artigo 1, seção 1.1;
2. respeita todas as invariantes do Artigo 1, seção 1.4;
3. não introduz nada do anti-escopo do Artigo 1, seção 1.3;
4. tem critérios de aceite objetivos e verificáveis por teste;
5. considera os impactos sobre validação, normalização e motor de detecção;
6. define testes suficientes para comprovar o comportamento;
7. justifica dependências novas (Artigo 3, seção 3.2) e mudanças de arquitetura;
8. identifica claramente as suposições e as decisões em aberto;
9. foi aprovada pelas duas responsáveis.

### 6.4 Processo de emenda

Esta Constituição só PODE ser alterada por emenda. Toda emenda DEVE:

1. identificar o artigo, a seção e a regra modificados;
2. apresentar a justificativa da mudança;
3. descrever os impactos sobre arquitetura, especificações, código e testes existentes;
4. ser revisada e aprovada pelas duas responsáveis, em pull request próprio que altere somente
   este documento;
5. registrar no Histórico de alterações a data, a nova versão e a descrição.

**Versionamento:**
- MAJOR: remove ou altera uma invariante, um princípio ou um item do anti-escopo;
- MINOR: acrescenta uma regra, um artigo ou uma seção;
- PATCH: corrige redação sem mudar o significado.

Nenhuma alteração DEVE ser feita de forma silenciosa, nem apenas para acomodar uma
implementação que contrarie os princípios estabelecidos. Se o código contraria a Constituição,
o código DEVE ser corrigido; a emenda só é o caminho quando a regra é que está errada.

---

## Anexo A: Suposições a validar

| ID | Suposição | Onde |
|---|---|---|
| S-01 | O projeto é acadêmico e demonstrativo, sem uso em produção corporativa. | Art. 1, 1.1 |
| S-02 | A aplicação roda em ambiente local ou controlado de demonstração. | Art. 5, 5.4 |
| S-03 | Formato único de erro `{"error": {"code", "message", "details"}}`. | Art. 4, 4.4 |
| S-04 | Meta de 80% de cobertura em `models/`, `services/` e `detection/`. | Art. 4, 4.8 |

## Anexo B: Decisões em aberto

| ID | Decisão | Situação |
|---|---|---|
| D-01 | Ferramenta para medir cobertura (exige dependência nova). | `[PENDENTE]` |
| D-02 | Integração contínua com GitHub Actions, que fica fora da pasta da dupla no repositório da turma. | `[PENDENTE]` autorização do professor |
| D-03 | Se os alertas terão severidade e um identificador próprio. | `[PENDENTE]` |
| D-04 | Se `username` deve ignorar diferença entre maiúsculas e minúsculas. Hoje, diferencia. | `[PENDENTE]` |

## Histórico de alterações

| Versão | Data | Descrição |
|---|---|---|
| 1.0.0 | 15/12/2026 | Versão inicial, proposta para aprovação da dupla. |
