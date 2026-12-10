# Relatório de implementação — backend NightWatch

Data: 10/12/2026 · Versão da API: 0.1.0

## Resumo

O backend do NightWatch está implementado e testado: API FastAPI com `POST /api/analyze` e
`GET /api/health`, validação e normalização dos lotes, motor de detecção independente do HTTP
com as regras **AUTH-001**, **AUTH-002** e **AUTH-003**, alertas padronizados com evidências,
validação de cenário (esperado x obtido) e respostas de erro estruturadas.

A suíte tem **169 testes, todos passando** (Windows, Python 3.15.2, instalação limpa a partir
de `requirements-dev.txt`). Todos os critérios de aceite do PRD (1.1 a 6.3) têm pelo menos um
teste. A versão entregue pelo agente tinha 145 testes, rodados em Python 3.13.18 e 3.11.18
(Linux); a revisão de 10/12/2026 corrigiu três defeitos e acrescentou 24 testes (ver
"Revisão de 10/12/2026", abaixo).

## O que foi implementado

| Componente | Arquivos | Situação |
|---|---|---|
| API REST (rotas, respostas, docs OpenAPI) | `backend/main.py`, `backend/api/routes.py` | Implementado e testado |
| Erros padronizados (400, 404, 405, 413, 422, 500) | `backend/api/errors.py` | Implementado e testado |
| Limite de 2 MB antes do parse e log sem conteúdo dos eventos | `backend/api/middleware.py` | Implementado e testado |
| Modelos internos (evento e alerta) | `backend/models/event.py`, `alert.py` | Implementado |
| Parâmetros das regras com limites | `backend/models/rules.py` | Implementado e testado |
| Contrato JSON (Pydantic) | `backend/models/schemas.py` | Implementado e testado |
| Validação do lote e mensagens em português | `backend/services/validator.py` | Implementado e testado |
| Normalização (UTC, IP canônico, ordenação) | `backend/services/normalizer.py` | Implementado e testado |
| Métricas, mensagens e formato dos alertas | `backend/services/alert_service.py` | Implementado e testado |
| Validação de cenário | `backend/services/scenario.py` | Implementado e testado |
| Fluxo completo sem HTTP | `backend/services/analysis.py` | Implementado e testado |
| Motor de detecção | `backend/detection/engine.py` | Implementado e testado |
| AUTH-001 — Possible Brute Force | `backend/detection/auth_001.py` | Implementado e testado |
| AUTH-002 — Success After Failures | `backend/detection/auth_002.py` | Implementado e testado |
| AUTH-003 — Out-of-Hours Login | `backend/detection/auth_003.py` | Implementado e testado |
| Exemplos de entrada e saída reais | `examples/` | 6 cenários, verificados por teste |
| Documentação | `README.md`, `docs/api.md`, `docs/decisoes-backend.md` | Concluída |

## Cobertura dos critérios de aceite do PRD

| Critério | O que garante | Testes |
|---|---|---|
| 1.1 | Lote inválido rejeitado por inteiro, com evento e campo, sem executar nenhuma regra (espião no motor) | `test_validator.py`, `test_api.py` |
| 1.2 | Lote vazio: métricas zeradas e mensagem sem alertas | `test_alerts.py`, `test_api.py` |
| 1.3 | Fora de ordem ou com fusos diferentes: mesmo resultado | `test_alerts.py`, `test_auth_001.py`, `test_auth_002.py`, `test_normalizer.py` |
| 1.4 | Mais de 10.000 eventos (422) ou mais de 2 MB (413); exatamente 10.000 eventos e exatamente 2 MB passam | `test_validator.py`, `test_api.py` |
| 1.5 | Desempate por `id` | `test_normalizer.py` |
| 2.1–2.6 | AUTH-001: limiar, IPs separados, 300 s inclusivo, 301 s fora, um alerta por IP | `test_auth_001.py` |
| 2.7, 3.10, 4.7 | Parâmetros fora dos limites identificados, nas duas regras de contagem; limites 2, 100, 1 e 3.600 aceitos | `test_validator.py`, `test_auth_003.py` |
| 3.1–3.9 | AUTH-002: par IP + conta, sequência zerada, janela inclusiva, várias sequências | `test_auth_002.py` |
| 4.1–4.6 | AUTH-003: fora/dentro do horário, limites, falhas ignoradas, fuso da política | `test_auth_003.py` |
| 5.1–5.4 | Métricas, alertas com regra/alvo/evidências, aviso de "possível", amostra do Conceito | `test_alerts.py`, `test_api.py` |
| 6.1–6.3 | Validação de cenário: igual, ausentes, inesperados, sem alvos, lista vazia | `test_scenario.py` |

## Resultados dos testes

| Arquivo | Testes |
|---|---|
| `tests/test_validator.py` | 61 |
| `tests/test_api.py` | 30 |
| `tests/test_auth_003.py` | 18 |
| `tests/test_auth_002.py` | 15 |
| `tests/test_auth_001.py` | 13 |
| `tests/test_scenario.py` | 11 |
| `tests/test_alerts.py` | 8 |
| `tests/test_examples.py` | 7 |
| `tests/test_normalizer.py` | 6 |
| **Total** | **169** |

<details>
<summary>Saída completa de <code>python -m pytest -v</code> (Windows, Python 3.15.2)</summary>

```
============================= test session starts =============================
platform win32 -- Python 3.15.2, pytest-9.2.0, pluggy-1.7.0 -- ...\roberta-e-victoria\.venv\Scripts\python.exe
rootdir: ...\roberta-e-victoria
configfile: pyproject.toml
testpaths: tests
plugins: anyio-4.16.0
collecting ... collected 169 items

tests/test_alerts.py::test_motor_executa_as_tres_regras_e_ordena_os_alertas PASSED [  0%]
tests/test_alerts.py::test_amostra_do_conceito_gera_um_alerta_auth_001 PASSED [  1%]
tests/test_alerts.py::test_resultado_independe_da_ordem_e_do_fuso_dos_timestamps PASSED [  1%]
tests/test_alerts.py::test_lote_vazio_tem_metricas_zeradas_e_mensagem_sem_alertas PASSED [  2%]
tests/test_alerts.py::test_resumo_conta_alertas_por_regra_incluindo_zeros PASSED [  2%]
tests/test_alerts.py::test_mensagem_com_alertas_deixa_claro_que_e_possivel_e_nao_confirmado PASSED [  3%]
tests/test_alerts.py::test_alerta_no_formato_da_api_tem_todos_os_campos PASSED [  4%]
tests/test_alerts.py::test_parametros_usados_sao_devolvidos_na_resposta PASSED [  4%]
tests/test_api.py::test_health PASSED                                    [  5%]
tests/test_api.py::test_requisicao_valida_com_alertas PASSED             [  5%]
tests/test_api.py::test_requisicao_valida_sem_alertas PASSED             [  6%]
tests/test_api.py::test_lote_vazio_retorna_resultado_zerado PASSED       [  7%]
tests/test_api.py::test_resposta_com_validacao_de_cenario PASSED         [  7%]
tests/test_api.py::test_parametros_personalizados PASSED                 [  8%]
tests/test_api.py::test_json_malformado_retorna_400 PASSED               [  8%]
tests/test_api.py::test_evento_invalido_retorna_422_e_identifica_evento_e_campo[mutation0-source_ip] PASSED [  9%]
tests/test_api.py::test_evento_invalido_retorna_422_e_identifica_evento_e_campo[mutation1-timestamp] PASSED [ 10%]
tests/test_api.py::test_evento_invalido_retorna_422_e_identifica_evento_e_campo[mutation2-timestamp] PASSED [ 10%]
tests/test_api.py::test_evento_invalido_retorna_422_e_identifica_evento_e_campo[mutation3-timestamp] PASSED [ 11%]
tests/test_api.py::test_evento_invalido_retorna_422_e_identifica_evento_e_campo[mutation4-status] PASSED [ 11%]
tests/test_api.py::test_campo_ausente_retorna_422 PASSED                 [ 12%]
tests/test_api.py::test_ids_duplicados_retornam_422 PASSED               [ 13%]
tests/test_api.py::test_lote_invalido_nao_executa_nenhuma_regra[mutation0] PASSED [ 13%]
tests/test_api.py::test_lote_invalido_nao_executa_nenhuma_regra[mutation1] PASSED [ 14%]
tests/test_api.py::test_lote_com_exatamente_10000_eventos_e_aceito PASSED [ 14%]
tests/test_api.py::test_parametros_incorretos_retornam_422 PASSED        [ 15%]
tests/test_api.py::test_campo_events_ausente_retorna_422 PASSED          [ 15%]
tests/test_api.py::test_corpo_acima_de_2_mb_retorna_413 PASSED           [ 16%]
tests/test_api.py::test_corpo_com_exatamente_2_mb_passa_pelo_limite_e_um_byte_a_mais_nao PASSED [ 17%]
tests/test_api.py::test_corpo_acima_de_2_mb_sem_content_length_retorna_413 PASSED [ 17%]
tests/test_api.py::test_muitos_erros_sao_limitados_na_resposta PASSED    [ 18%]
tests/test_api.py::test_erro_inesperado_retorna_500_sem_detalhes_internos PASSED [ 18%]
tests/test_api.py::test_rota_inexistente_retorna_404_padronizado PASSED  [ 19%]
tests/test_api.py::test_metodo_nao_permitido_retorna_405_padronizado PASSED [ 20%]
tests/test_api.py::test_cors_permite_a_origem_do_frontend PASSED         [ 20%]
tests/test_api.py::test_cors_nao_libera_origens_desconhecidas PASSED     [ 21%]
tests/test_api.py::test_toda_resposta_tem_request_id PASSED              [ 21%]
tests/test_api.py::test_log_nao_registra_conteudo_dos_eventos PASSED     [ 22%]
tests/test_auth_001.py::test_quatro_falhas_na_janela_nao_geram_alerta PASSED [ 23%]
tests/test_auth_001.py::test_cinco_falhas_na_janela_geram_alerta_com_os_cinco_ids PASSED [ 23%]
tests/test_auth_001.py::test_falhas_de_ips_diferentes_nao_sao_somadas PASSED [ 24%]
tests/test_auth_001.py::test_cinco_falhas_em_301_segundos_nao_geram_alerta PASSED [ 24%]
tests/test_auth_001.py::test_cinco_falhas_em_exatamente_300_segundos_geram_alerta PASSED [ 25%]
tests/test_auth_001.py::test_sucessos_nao_contam_e_ha_um_unico_alerta_por_ip PASSED [ 26%]
tests/test_auth_001.py::test_nova_rajada_do_mesmo_ip_apos_o_disparo_nao_gera_segundo_alerta PASSED [ 26%]
tests/test_auth_001.py::test_eventos_fora_de_ordem_sao_analisados_corretamente PASSED [ 27%]
tests/test_auth_001.py::test_janela_deslizante_descarta_falhas_antigas PASSED [ 27%]
tests/test_auth_001.py::test_ips_diferentes_geram_alertas_independentes PASSED [ 28%]
tests/test_auth_001.py::test_parametros_personalizados_sao_respeitados PASSED [ 28%]
tests/test_auth_001.py::test_alerta_explica_o_motivo_e_as_contas_alvo PASSED [ 29%]
tests/test_auth_001.py::test_lote_vazio_nao_gera_alerta PASSED           [ 30%]
tests/test_auth_002.py::test_cinco_falhas_seguidas_de_sucesso_geram_alerta PASSED [ 30%]
tests/test_auth_002.py::test_quantidade_insuficiente_de_falhas_nao_gera_alerta PASSED [ 31%]
tests/test_auth_002.py::test_sucesso_de_outro_ip_nao_gera_alerta_nem_encerra_a_sequencia PASSED [ 31%]
tests/test_auth_002.py::test_sucesso_de_outra_conta_nao_gera_alerta_nem_encerra_a_sequencia PASSED [ 32%]
tests/test_auth_002.py::test_sucesso_intermediario_zera_a_sequencia PASSED [ 33%]
tests/test_auth_002.py::test_eventos_de_outros_pares_nao_entram_nas_evidencias PASSED [ 33%]
tests/test_auth_002.py::test_sucesso_a_exatamente_600_segundos_da_primeira_falha_gera_alerta PASSED [ 34%]
tests/test_auth_002.py::test_sucesso_fora_da_janela_nao_gera_alerta PASSED [ 34%]
tests/test_auth_002.py::test_falha_mais_antiga_que_a_janela_fica_fora_das_evidencias PASSED [ 35%]
tests/test_auth_002.py::test_duas_sequencias_validas_geram_dois_alertas PASSED [ 36%]
tests/test_auth_002.py::test_falhas_sem_sucesso_nao_geram_alerta PASSED  [ 36%]
tests/test_auth_002.py::test_segundo_sucesso_logo_apos_o_alerta_nao_repete_o_alerta PASSED [ 37%]
tests/test_auth_002.py::test_eventos_fora_de_ordem_sao_analisados_corretamente PASSED [ 37%]
tests/test_auth_002.py::test_parametros_personalizados_sao_respeitados PASSED [ 38%]
tests/test_auth_002.py::test_alerta_explica_o_motivo PASSED              [ 39%]
tests/test_auth_003.py::test_login_fora_do_horario_gera_alerta PASSED    [ 39%]
tests/test_auth_003.py::test_login_dentro_do_horario_nao_gera_alerta PASSED [ 40%]
tests/test_auth_003.py::test_limites_exatos_do_horario_permitido[07:59:59-1] PASSED [ 40%]
tests/test_auth_003.py::test_limites_exatos_do_horario_permitido[08:00:00-0] PASSED [ 41%]
tests/test_auth_003.py::test_limites_exatos_do_horario_permitido[17:59:59-0] PASSED [ 42%]
tests/test_auth_003.py::test_limites_exatos_do_horario_permitido[18:00:00-1] PASSED [ 42%]
tests/test_auth_003.py::test_falha_fora_do_horario_nao_gera_alerta PASSED [ 43%]
tests/test_auth_003.py::test_avaliacao_usa_o_fuso_da_politica_e_nao_o_do_log PASSED [ 43%]
tests/test_auth_003.py::test_tres_sucessos_fora_do_horario_geram_tres_alertas PASSED [ 44%]
tests/test_auth_003.py::test_mesmo_instante_com_offsets_diferentes_tem_o_mesmo_resultado PASSED [ 44%]
tests/test_auth_003.py::test_diferentes_fusos_da_politica[America/Sao_Paulo-0] PASSED [ 45%]
tests/test_auth_003.py::test_diferentes_fusos_da_politica[UTC-0] PASSED  [ 46%]
tests/test_auth_003.py::test_diferentes_fusos_da_politica[Asia/Tokyo-1] PASSED [ 46%]
tests/test_auth_003.py::test_diferentes_fusos_da_politica[America/Los_Angeles-1] PASSED [ 47%]
tests/test_auth_003.py::test_horario_de_verao_e_respeitado_pelo_fuso PASSED [ 47%]
tests/test_auth_003.py::test_politica_personalizada PASSED               [ 48%]
tests/test_auth_003.py::test_intervalos_que_atravessam_a_meia_noite_nao_sao_suportados[22:00-06:00] PASSED [ 49%]
tests/test_auth_003.py::test_intervalos_que_atravessam_a_meia_noite_nao_sao_suportados[08:00-08:00] PASSED [ 49%]
tests/test_examples.py::test_existem_exemplos PASSED                     [ 50%]
tests/test_examples.py::test_resposta_salva_corresponde_a_resposta_real[01_forca_bruta] PASSED [ 50%]
tests/test_examples.py::test_resposta_salva_corresponde_a_resposta_real[02_sucesso_apos_falhas] PASSED [ 51%]
tests/test_examples.py::test_resposta_salva_corresponde_a_resposta_real[03_login_fora_do_horario] PASSED [ 52%]
tests/test_examples.py::test_resposta_salva_corresponde_a_resposta_real[04_cenario_completo_com_validacao] PASSED [ 52%]
tests/test_examples.py::test_resposta_salva_corresponde_a_resposta_real[05_sem_alertas] PASSED [ 53%]
tests/test_examples.py::test_resposta_salva_corresponde_a_resposta_real[06_lote_invalido] PASSED [ 53%]
tests/test_normalizer.py::test_timestamp_com_offset_e_convertido_para_utc PASSED [ 54%]
tests/test_normalizer.py::test_campos_sao_preservados PASSED             [ 55%]
tests/test_normalizer.py::test_ip_e_convertido_para_a_forma_canonica PASSED [ 55%]
tests/test_normalizer.py::test_eventos_sao_ordenados_cronologicamente_mesmo_com_fusos_diferentes PASSED [ 56%]
tests/test_normalizer.py::test_empate_de_timestamp_e_resolvido_pelo_id PASSED [ 56%]
tests/test_normalizer.py::test_lote_vazio_resulta_em_lista_vazia PASSED  [ 57%]
tests/test_scenario.py::test_validacao_passa_quando_o_esperado_e_igual_ao_detectado PASSED [ 57%]
tests/test_scenario.py::test_validacao_falha_e_lista_ausentes_e_inesperados PASSED [ 58%]
tests/test_scenario.py::test_pares_ip_e_conta_sao_comparados_na_auth_002 PASSED [ 59%]
tests/test_scenario.py::test_conta_diferente_na_auth_002_faz_a_validacao_falhar PASSED [ 59%]
tests/test_scenario.py::test_sem_alvos_esperados_nao_ha_validacao PASSED [ 60%]
tests/test_scenario.py::test_somente_regras_com_alvos_informados_sao_validadas PASSED [ 60%]
tests/test_scenario.py::test_lista_vazia_com_alerta_faz_a_validacao_falhar PASSED [ 61%]
tests/test_scenario.py::test_lista_vazia_sem_alerta_passa PASSED         [ 62%]
tests/test_scenario.py::test_grafias_diferentes_do_mesmo_ip_sao_o_mesmo_alvo PASSED [ 62%]
tests/test_scenario.py::test_auth_003_usa_a_conta_como_alvo PASSED       [ 63%]
tests/test_scenario.py::test_validacao_geral_falha_se_qualquer_regra_falhar PASSED [ 63%]
tests/test_validator.py::test_requisicao_valida_usa_parametros_padrao PASSED [ 64%]
tests/test_validator.py::test_lote_vazio_e_valido PASSED                 [ 65%]
tests/test_validator.py::test_ipv6_e_aceito PASSED                       [ 65%]
tests/test_validator.py::test_campo_obrigatorio_ausente_indica_evento_e_campo PASSED [ 66%]
tests/test_validator.py::test_ip_invalido_e_rejeitado[999.1.1.1] PASSED  [ 66%]
tests/test_validator.py::test_ip_invalido_e_rejeitado[192.0.2] PASSED    [ 67%]
tests/test_validator.py::test_ip_invalido_e_rejeitado[abc] PASSED        [ 68%]
tests/test_validator.py::test_ip_invalido_e_rejeitado[] PASSED           [ 68%]
tests/test_validator.py::test_ip_invalido_e_rejeitado[192.0.2.045] PASSED [ 69%]
tests/test_validator.py::test_timestamp_invalido_ou_sem_fuso_e_rejeitado[2026-12-09T14:00:00-fuso] PASSED [ 69%]
tests/test_validator.py::test_timestamp_invalido_ou_sem_fuso_e_rejeitado[2026-12-09-fuso] PASSED [ 70%]
tests/test_validator.py::test_timestamp_invalido_ou_sem_fuso_e_rejeitado[ontem \xe0s 14h-ISO 8601] PASSED [ 71%]
tests/test_validator.py::test_timestamp_invalido_ou_sem_fuso_e_rejeitado[2026-13-09T14:00:00Z-ISO 8601] PASSED [ 71%]
tests/test_validator.py::test_timestamp_invalido_ou_sem_fuso_e_rejeitado[1765288800-texto ISO 8601] PASSED [ 72%]
tests/test_validator.py::test_timestamp_nos_limites_do_calendario_e_rejeitado[0001-01-01T00:00:00+01:00] PASSED [ 72%]
tests/test_validator.py::test_timestamp_nos_limites_do_calendario_e_rejeitado[0001-01-01T01:00:00Z] PASSED [ 73%]
tests/test_validator.py::test_timestamp_nos_limites_do_calendario_e_rejeitado[9999-12-31T23:00:00Z] PASSED [ 73%]
tests/test_validator.py::test_timestamp_nos_limites_do_calendario_e_rejeitado[9999-12-31T23:00:00-14:00] PASSED [ 74%]
tests/test_validator.py::test_timestamp_no_limite_suportado_e_analisado_em_qualquer_fuso[0001-01-02T00:00:00Z-Asia/Manila] PASSED [ 75%]
tests/test_validator.py::test_timestamp_no_limite_suportado_e_analisado_em_qualquer_fuso[9999-12-30T23:59:59Z-Pacific/Kiritimati] PASSED [ 75%]
tests/test_validator.py::test_status_desconhecido_e_rejeitado[SUCCESS] PASSED [ 76%]
tests/test_validator.py::test_status_desconhecido_e_rejeitado[blocked] PASSED [ 76%]
tests/test_validator.py::test_status_desconhecido_e_rejeitado[] PASSED   [ 77%]
tests/test_validator.py::test_status_desconhecido_e_rejeitado[None] PASSED [ 78%]
tests/test_validator.py::test_campo_extra_e_rejeitado PASSED             [ 78%]
tests/test_validator.py::test_id_vazio_ou_nao_textual_e_rejeitado[] PASSED [ 79%]
tests/test_validator.py::test_id_vazio_ou_nao_textual_e_rejeitado[   ] PASSED [ 79%]
tests/test_validator.py::test_id_vazio_ou_nao_textual_e_rejeitado[123] PASSED [ 80%]
tests/test_validator.py::test_ids_duplicados_rejeitam_o_lote_e_apontam_a_repeticao PASSED [ 81%]
tests/test_validator.py::test_todos_os_problemas_do_lote_sao_listados PASSED [ 81%]
tests/test_validator.py::test_lote_acima_do_limite_de_eventos_e_rejeitado PASSED [ 82%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules0-rules.auth_001.min_failures-maior ou igual a 2] PASSED [ 82%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules1-rules.auth_001.min_failures-menor ou igual a 100] PASSED [ 83%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules2-rules.auth_001.window_seconds-maior ou igual a 1] PASSED [ 84%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules3-rules.auth_001.window_seconds-menor ou igual a 3600] PASSED [ 84%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules4-rules.auth_002.min_failures-maior ou igual a 2] PASSED [ 85%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules5-rules.auth_002.min_failures-menor ou igual a 100] PASSED [ 85%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules6-rules.auth_002.window_seconds-maior ou igual a 1] PASSED [ 86%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules7-rules.auth_002.window_seconds-3600] PASSED [ 86%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules8-rules.auth_002.min_failures-n\xfamero inteiro] PASSED [ 87%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules9-rules.auth_002.min_failures-n\xfamero inteiro] PASSED [ 88%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules10-rules.auth_003.start_time-HH:MM] PASSED [ 88%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules11-rules.auth_003.end_time-HH:MM] PASSED [ 89%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules12-rules.auth_003.start_time-HH:MM] PASSED [ 89%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules13-rules.auth_003.end_time-HH:MM] PASSED [ 90%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules14-rules.auth_003.timezone-IANA] PASSED [ 91%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules15-rules.auth_003.timezone-IANA] PASSED [ 91%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules16-rules.auth_003.timezone-IANA] PASSED [ 92%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules17-rules.auth_003.timezone-IANA] PASSED [ 92%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules18-rules.auth_003.timezone-IANA] PASSED [ 93%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules19-rules.auth_003-meia-noite] PASSED [ 94%]
tests/test_validator.py::test_parametros_invalidos_identificam_o_parametro[rules20-rules.auth_004-n\xe3o permitido] PASSED [ 94%]
tests/test_validator.py::test_limites_dos_parametros_sao_inclusivos[params0-auth_001] PASSED [ 95%]
tests/test_validator.py::test_limites_dos_parametros_sao_inclusivos[params0-auth_002] PASSED [ 95%]
tests/test_validator.py::test_limites_dos_parametros_sao_inclusivos[params1-auth_001] PASSED [ 96%]
tests/test_validator.py::test_limites_dos_parametros_sao_inclusivos[params1-auth_002] PASSED [ 97%]
tests/test_validator.py::test_alvo_esperado_com_ip_invalido_e_rejeitado PASSED [ 97%]
tests/test_validator.py::test_corpo_com_formato_errado_e_rejeitado[payload0-objeto JSON] PASSED [ 98%]
tests/test_validator.py::test_corpo_com_formato_errado_e_rejeitado[payload1-Campo obrigat\xf3rio] PASSED [ 98%]
tests/test_validator.py::test_corpo_com_formato_errado_e_rejeitado[x-objeto JSON] PASSED [ 99%]
tests/test_validator.py::test_evento_que_nao_e_objeto_e_rejeitado PASSED [100%]

============================= 169 passed in 1.14s =============================
```

</details>

`ruff check` e `ruff format --check`: sem apontamentos. A versão original (145 testes) também
foi executada em Python 3.11.18, em ambiente novo instalado só com `requirements-dev.txt`;
essa repetição não foi refeita após a revisão.

## Verificações adicionais

**Testes contra defeitos introduzidos de propósito.** Para conferir que os testes de fato
protegem as regras, cada defeito abaixo foi inserido no código, a suíte foi executada e o
código foi restaurado. Todos foram detectados.

| Defeito introduzido | Testes que falharam |
|---|---|
| AUTH-001: janela exclusiva (`>=` no lugar de `>`) | 2 |
| AUTH-001: sem o limite de um alerta por IP | 1 |
| AUTH-001: sucessos entram na contagem | 5 |
| AUTH-002: sucesso não zera a sequência | 2 |
| AUTH-002: sequência ignora a conta | 2 |
| AUTH-002: sequência ignora o IP | 8 |
| AUTH-002: janela exclusiva | 2 |
| AUTH-003: limites invertidos (início exclusivo, fim inclusivo) | 3 |
| AUTH-003: ignora o fuso da política | 10 |
| AUTH-003: considera falhas | 4 |
| Ordenação sem desempate por `id` | 1 |
| Normalização sem conversão para UTC | 2 |
| Validação sem checagem de IDs repetidos | 1 |
| IDs repetidos checados depois do motor de detecção (revisão) | 1 |
| Limite de 2 MB exclusivo: `>=` no lugar de `>` (revisão) | 1 |
| Limites de `min_failures` ou `window_seconds` exclusivos (revisão) | 1 cada |
| Timestamp sem folga no fim do calendário (revisão) | 1 |
| Fuso validado só pela abertura do arquivo, sem a lista IANA (revisão) | 1 |

Na revisão, a suíte foi interrompida na primeira falha (`pytest -x`), então "1" significa
"pelo menos um teste falhou".

**Outras verificações executadas**

- API iniciada com `uvicorn backend.main:app`: `/api/health`, `/api/analyze`, `/docs` e
  `/openapi.json` responderam 200; a leitura do `.env` foi confirmada.
- Suíte executada sem base de fusos do sistema (`PYTHONTZPATH` vazio), simulando o Windows:
  145 testes passando com o pacote `tzdata`.
- Lote de 10.000 eventos sintéticos (cerca de 1,2 MB): cerca de 100 ms de ponta a ponta pela API
  (Linux). Na revisão, com uvicorn no Windows: cerca de 190 ms para 1,27 MB.
- Upload sem `Content-Length` (transferência em partes) acima de 2 MB: rejeitado com 413.
- Tipos TypeScript de `docs/api.md` compilados em modo `strict` contra as respostas reais de
  `examples/responses/`.

## Correções feitas durante o trabalho

1. **Teste faltante na AUTH-001.** A verificação com defeitos introduzidos mostrou que remover
   o limite de "um alerta por IP" não quebrava nenhum teste, porque nenhum cenário tinha uma
   segunda rajada completa. Foi criado
   `test_nova_rajada_do_mesmo_ip_apos_o_disparo_nao_gera_segundo_alerta`.
2. **Cliente HTTP dos testes.** O Starlette 1.10 marca o uso de `httpx` no `TestClient` como
   obsoleto e recomenda `httpx2`. A dependência de desenvolvimento foi trocada para `httpx2`,
   e a suíte roda sem avisos.
3. **Exemplos verificáveis.** Os exemplos de resposta são gerados pela própria API
   (`python -m examples.gerar_respostas`) e conferidos por `tests/test_examples.py`, para que a
   documentação não fique desatualizada em relação ao código.

## Revisão de 10/12/2026

Conferência do backend contra o PRD, o design e o enunciado do laboratório
(`10_Laboratorio_miniaplicacao.md`). Cada defeito ganhou primeiro um teste que falhava; a
correção veio depois.

**Defeitos corrigidos**

1. **HTTP 500 com timestamp nos limites do calendário** (critério 1.1). Um timestamp aceito
   pela validação, como `0001-01-01T00:00:00+01:00` ou `9999-12-31T23:00:00Z`, estourava
   (`OverflowError`) ao ser convertido para UTC ou para o fuso da AUTH-003, e a API respondia
   500 em vez de rejeitar o lote. Agora o instante precisa estar entre
   `0001-01-02T00:00:00Z` e `9999-12-30T23:59:59Z` (um dia de folga em cada ponta; nenhum fuso
   da base IANA passa de 16 h de diferença do UTC), e o lote é rejeitado com 422 apontando
   evento e campo. Arquivo: `backend/models/schemas.py`.
2. **Fuso inválido aceito no Windows** (critério 4.7). A validação só tentava abrir o fuso com
   `ZoneInfo(nome)`. No Windows, o sistema de arquivos ignora espaço e ponto no fim do nome,
   então `"America/Sao_Paulo "` e `"America/Sao_Paulo."` eram aceitos e voltavam assim na
   resposta e nas mensagens dos alertas; no Linux, eram recusados. Agora o nome é comparado com
   a lista de `zoneinfo.available_timezones()`. Arquivo: `backend/models/rules.py`.
3. **`HH:MM` com dígitos de outros alfabetos** (critério 4.7). A expressão usava `\d`, que em
   Python aceita `٨` ou `８`. Valores como `0٨:00` passavam pelo formato e falhavam depois, com
   mensagem em inglês e apontando `rules.auth_003` em vez do parâmetro. Agora a expressão usa
   `[0-9]`. Arquivo: `backend/models/rules.py`.

**Testes acrescentados (lacunas de cobertura)**

- Critério 1.1, "E nenhuma regra é executada": antes, só a mensagem de erro era conferida; se
  a checagem de IDs repetidos fosse movida para depois do motor, nenhum teste falharia. Agora um
  espião no motor confirma que ele não é chamado.
- Critério 1.4: exatamente 10.000 eventos são aceitos, e um corpo de exatamente 2 MB passa
  pelo limite, enquanto 1 byte a mais é recusado.
- Critérios 2.7 e 3.10: os limites de `min_failures` da AUTH-002 e a janela máxima da
  AUTH-001 não tinham teste; os valores-limite aceitos (2, 100, 1 e 3.600) também não.

Nenhum teste existente foi removido ou afrouxado.

## Pendências

- Decisões tomadas como premissas provisórias e que a dupla precisa confirmar estão listadas
  ao fim de [`decisoes-backend.md`](decisoes-backend.md) (alvo da AUTH-003 na validação de
  cenário, severidade e ID de alerta, ligar/desligar regras, maiúsculas em `username`,
  formato de erro).
- Fora do escopo deste trabalho: o frontend, a pipeline de CI (GitHub Actions) e os artefatos
  acadêmicos da dupla (`docs/spec.md`, `docs/plano.md`, `docs/revisao.md`).
