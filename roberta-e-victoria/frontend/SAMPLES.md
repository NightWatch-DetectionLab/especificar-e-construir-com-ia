# Amostras e fixtures

Os contratos em `src/types/` seguem os [schemas Pydantic](../backend/models/schemas.py) e o comportamento da [análise](../backend/services/analysis.py) e da [validação de cenários](../backend/services/scenario.py). Dados lidos de JSON continuam `unknown` na fronteira externa. O TypeScript descreve a forma dos dados, e o backend continua responsável pela validação em runtime. Omissão de uma regra ou de um parâmetro aplica o padrão do backend. Nas expectativas, omissão ou `null` pula a comparação, e `[]` espera zero alvos.

## Amostras do produto

`public/samples/` contém cópias das requisições sintéticas 01–05 de [`examples/requests/`](../examples/requests/). O diretório público permite servir as amostras como JSON no build do frontend. Os arquivos cobrem as três regras, o cenário com configuração e validação, e uma análise sem alertas. A cópia preserva o envelope, inclusive `rules` e `expected_targets` no exemplo 04.

Para atualizar uma amostra, sincronize a cópia a partir do arquivo de origem com o mesmo nome. Os testes comparam o conteúdo JSON das duas versões e verificam o catálogo público. Diferenças de formatação ou de fim de linha são irrelevantes para essa comparação.

## Fixtures de teste

Os testes leem os exemplos diretamente de [`examples/`](../examples/). As requisições 01–07 e as respostas 01–10 já são verificadas pela [suíte do backend](../tests/test_examples.py). O leitor de fixtures vive em `tests/fixtures/`. O exemplo 06 tem uma requisição inválida, e o 07 cobre um único evento. O 04 traz validação divergente em uma resposta de sucesso.

Para 08–10, as respostas versionadas representam 10.000 eventos aceitos, 10.001 eventos rejeitados e um corpo acima de 2 MiB. O [gerador Python](../examples/lotes_extremos.py) monta as requisições em memória. Em futuros testes de volume no frontend, gerar dados em memória conforme o caso, a partir dos limites da ingestão. Nenhuma resposta de teste é servida pela aplicação.
