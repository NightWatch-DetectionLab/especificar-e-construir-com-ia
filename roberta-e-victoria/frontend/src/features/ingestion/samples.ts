import type { AnalysisDraft } from '@/features/analysis/submission'
import type { RuleId } from '@/types/rules'
import { draftFromJson } from './draft'
import type { OfficialSampleId } from './types'

export interface OfficialSample {
  id: OfficialSampleId
  title: string
  description: string
  /** Regras demonstradas pela amostra; vazio quando o lote não gera alertas. */
  rules: readonly RuleId[]
  /** Nome do arquivo versionado em public/samples/. */
  filename: string
}

export const OFFICIAL_SAMPLES: readonly OfficialSample[] = [
  {
    id: '01_forca_bruta',
    title: 'Força bruta',
    description: 'Várias falhas seguidas de um mesmo IP em poucos minutos.',
    rules: ['AUTH-001'],
    filename: '01_forca_bruta.json',
  },
  {
    id: '02_sucesso_apos_falhas',
    title: 'Sucesso após falhas',
    description: 'Um login bem-sucedido logo depois de falhas na mesma conta.',
    rules: ['AUTH-002'],
    filename: '02_sucesso_apos_falhas.json',
  },
  {
    id: '03_login_fora_do_horario',
    title: 'Login fora do horário',
    description: 'Um login bem-sucedido fora da janela de horário permitida.',
    rules: ['AUTH-003'],
    filename: '03_login_fora_do_horario.json',
  },
  {
    id: '04_cenario_completo_com_validacao',
    title: 'Cenário completo com validação',
    description:
      'As três regras no mesmo lote, com parâmetros e alvos esperados para validar o cenário.',
    rules: ['AUTH-001', 'AUTH-002', 'AUTH-003'],
    filename: '04_cenario_completo_com_validacao.json',
  },
  {
    id: '05_sem_alertas',
    title: 'Sem alertas',
    description: 'Atividade normal: nenhuma regra é acionada.',
    rules: [],
    filename: '05_sem_alertas.json',
  },
]

/*
  Origem das amostras: public/samples/ (cópias servidas ao frontend, mantidas
  idênticas a examples/requests/ por tests/api-examples.test.ts). Entram no
  bundle como JSON, sem Fetch nem estado de carregamento.
*/
const files = import.meta.glob<unknown>(
  '../../../public/samples/0[1-5]_*.json',
  {
    eager: true,
    import: 'default',
  },
)

function rawSample(sample: OfficialSample): unknown {
  const key = Object.keys(files).find((path) =>
    path.endsWith(`/${sample.filename}`),
  )
  if (key === undefined) throw new Error(`Amostra ausente: ${sample.filename}`)
  return files[key]
}

/** Rascunho novo (cópia profunda) da amostra; edições não alteram o catálogo. */
export function loadSampleDraft(id: OfficialSampleId): AnalysisDraft {
  const sample = OFFICIAL_SAMPLES.find((candidate) => candidate.id === id)
  if (!sample) throw new Error(`Amostra desconhecida: ${id}`)
  const copy: unknown = structuredClone(rawSample(sample))
  return draftFromJson(copy)
}
