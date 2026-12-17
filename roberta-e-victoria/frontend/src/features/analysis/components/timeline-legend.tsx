import { StarMarker } from '@/components/shared/star-marker'

/** Evolução (linhas) ou Volume (barras agrupadas). */
export type ChartMode = 'evolution' | 'volume'

/*
  Legenda do gráfico, com a mesma estrutura nos dois modos: "Sucessos",
  "Falhas" e, só quando há evidência, "Evidências". Só o desenho da amostra
  muda com o modo, e todas as amostras ocupam 22 x 14 px, então a legenda não
  muda de largura nem de posição ao alternar (nada do cabeçalho se desloca).
  Cada amostra repete a forma usada no gráfico (contínuo x tracejado nas
  linhas; sólido x vazado com contorno tracejado nas barras), de modo que a
  cor nunca é o único sinal.
*/

const SAMPLE_W = 22
const SAMPLE_H = 14

function SuccessSample({ mode }: { mode: ChartMode }) {
  return (
    <svg
      width={SAMPLE_W}
      height={SAMPLE_H}
      aria-hidden="true"
      data-slot="legend-sample-success"
    >
      {mode === 'evolution' ? (
        <line
          x1="0"
          x2={SAMPLE_W}
          y1="7"
          y2="7"
          className="stroke-(--d1)"
          strokeWidth="2"
        />
      ) : (
        <rect x="7" y="2" width="8" height="12" className="fill-(--d1)" />
      )}
    </svg>
  )
}

function FailureSample({ mode }: { mode: ChartMode }) {
  return (
    <svg
      width={SAMPLE_W}
      height={SAMPLE_H}
      aria-hidden="true"
      data-slot="legend-sample-failure"
    >
      {mode === 'evolution' ? (
        <line
          x1="0"
          x2={SAMPLE_W}
          y1="7"
          y2="7"
          className="stroke-(--d2)"
          strokeWidth="1.75"
          strokeDasharray="5 3"
        />
      ) : (
        <rect
          x="7.75"
          y="2.75"
          width="6.5"
          height="10.5"
          fillOpacity="0.14"
          className="fill-(--d2) stroke-(--d2)"
          strokeWidth="1.5"
          strokeDasharray="3 2"
        />
      )}
    </svg>
  )
}

export function ChartLegend({
  mode,
  showEvidence,
}: {
  mode: ChartMode
  showEvidence: boolean
}) {
  return (
    <ul
      aria-label="Legenda do gráfico"
      className="type-helper flex flex-wrap items-center gap-x-4 gap-y-1 text-fg-2"
      data-slot="timeline-legend"
    >
      <li
        className="flex items-center gap-2 whitespace-nowrap"
        data-slot="legend-success"
      >
        <SuccessSample mode={mode} />
        Sucessos
      </li>
      <li
        className="flex items-center gap-2 whitespace-nowrap"
        data-slot="legend-failure"
      >
        <FailureSample mode={mode} />
        Falhas
      </li>
      {showEvidence ? (
        <li
          className="flex items-center gap-2 whitespace-nowrap"
          data-slot="legend-evidence"
        >
          <span
            className="inline-flex items-center justify-center"
            style={{ width: SAMPLE_W, height: SAMPLE_H }}
          >
            <StarMarker className="size-3 text-(--d4)" />
          </span>
          Evidências
        </li>
      ) : null}
    </ul>
  )
}
