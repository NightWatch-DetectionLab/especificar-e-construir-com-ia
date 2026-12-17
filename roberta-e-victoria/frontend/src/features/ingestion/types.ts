import type { AnalysisDraft } from '@/features/analysis/submission'

export type OfficialSampleId =
  | '01_forca_bruta'
  | '02_sucesso_apos_falhas'
  | '03_login_fora_do_horario'
  | '04_cenario_completo_com_validacao'
  | '05_sem_alertas'

/** De onde veio o lote em memória. */
export type BatchOrigin =
  | { kind: 'sample'; sampleId: OfficialSampleId; title: string }
  | { kind: 'file'; fileName: string }

export type ImportFailureCause =
  | 'empty'
  | 'malformed-json'
  | 'unsupported-shape'
  | 'event-limit'
  | 'body-limit'
  | 'read-failed'

/** Falha de importação: o arquivo não chegou a virar rascunho. Não é erro da API nem de transporte. */
export interface ImportFailure {
  cause: ImportFailureCause
  message: string
  /** Linha e coluna (1-based) do erro de sintaxe, quando o navegador as informa. */
  location?: { line: number; column: number }
}

export type ImportResult =
  { ok: true; draft: AnalysisDraft } | { ok: false; error: ImportFailure }
