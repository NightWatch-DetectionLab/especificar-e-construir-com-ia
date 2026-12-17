import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { ObservatoryGraph } from '../types'
import { edgeCounts } from '../view-model'
import { NodeList } from './node-list'

export interface ReadingPanelProps {
  /** Grafo exibido (após teto de entidades e filtros). */
  graph: ObservatoryGraph
  /** Grafo completo da execução, de onde vêm as evidências ausentes. */
  built: ObservatoryGraph
  /** `describeGraph` do grafo exibido, mais as frases de filtro. */
  description: string
  selectedId: string | null
  onPick: (nodeId: string) => void
  /** Seção expandida. Recolhida por padrão; aberta se o canvas falhar. */
  open: boolean
  onOpenChange: (open: boolean) => void
}

/*
  Alternativa textual completa ao canvas: descrição, relações por tipo, lista
  de nós navegável por teclado e evidências ausentes. Dados sempre como texto.
  É uma disclosure (botão com aria-expanded dentro do título, padrão de
  acordeão): recolhida, o conteúdo fica `hidden`, mas montado, então a seleção
  e a posição da lista sobrevivem ao recolher.
*/
export function ReadingPanel({
  graph,
  built,
  description,
  selectedId,
  onPick,
  open,
  onOpenChange,
}: ReadingPanelProps) {
  const counts = edgeCounts(graph)
  const alertLabels = new Map(
    built.nodes.filter((n) => n.kind === 'alert').map((n) => [n.id, n.label]),
  )
  return (
    <section
      aria-labelledby="observatory-reading"
      data-slot="observatory-reading"
      data-open={open}
      className="rounded-lg border border-border bg-card text-card-foreground"
    >
      <h2 id="observatory-reading" className="type-section-title text-fg">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="observatory-reading-body"
          onClick={() => onOpenChange(!open)}
          className="flex w-full items-center gap-2 rounded-lg px-4 py-3 text-left transition-colors duration-(--dur-fast) ease-out hover:bg-raised"
        >
          <ChevronRight
            className={cn(
              'size-4 shrink-0 text-fg-2 transition-transform duration-(--dur-fast) motion-reduce:transition-none',
              open && 'rotate-90',
            )}
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span>Leitura alternativa</span>
          <span
            aria-hidden="true"
            className="type-helper hidden min-w-0 flex-1 truncate font-normal text-fg-2 sm:block"
          >
            Texto equivalente ao grafo: descrição, relações e lista de entidades
          </span>
        </button>
      </h2>

      <div
        id="observatory-reading-body"
        hidden={!open}
        className="grid gap-4 border-t border-border p-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
      >
        <div className="min-w-0 space-y-4">
          <div
            role="region"
            aria-label="Descrição textual do grafo"
            data-slot="observatory-description"
            className="space-y-1"
          >
            <h3 className="type-card-title text-fg">Descrição</h3>
            <p className="type-body text-fg [overflow-wrap:anywhere]">
              {description}
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="type-card-title text-fg">Relações por tipo</h3>
            {counts.length === 0 ? (
              <p className="type-helper text-fg-2">
                Nenhuma relação no grafo exibido.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="type-td w-full text-left">
                  <caption className="sr-only">
                    Quantidade de relações do grafo exibido, por tipo
                  </caption>
                  <thead>
                    <tr className="type-th text-fg-2">
                      <th scope="col" className="py-1 pr-3 font-semibold">
                        Relação
                      </th>
                      <th scope="col" className="py-1 pr-3 font-semibold">
                        Traço
                      </th>
                      <th scope="col" className="py-1 text-right font-semibold">
                        Quantidade
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {counts.map((row) => (
                      <tr key={row.kind} className="border-t border-border">
                        <th
                          scope="row"
                          className="py-1.5 pr-3 font-normal text-fg"
                        >
                          {row.label}
                        </th>
                        <td className="py-1.5 pr-3 text-fg-2">{row.dash}</td>
                        <td className="py-1.5 text-right text-fg tabular-nums">
                          {row.count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-2" data-slot="observatory-missing">
            <h3 className="type-card-title text-fg">
              Evidências ausentes do lote ({built.missingEvidence.length})
            </h3>
            {built.missingEvidence.length === 0 ? (
              <p className="type-helper text-fg-2">
                Nenhuma evidência ausente: todos os IDs citados pelos alertas
                estão no lote enviado.
              </p>
            ) : (
              <>
                <p className="type-helper text-fg-2">
                  A API citou estes eventos, mas eles não estão no lote enviado.
                  Eles não aparecem no grafo.
                </p>
                <ul aria-label="Evidências ausentes" className="space-y-1">
                  {built.missingEvidence.map(({ alertId, eventId }) => (
                    <li
                      key={`${alertId}>${eventId}`}
                      className="type-helper text-fg [overflow-wrap:anywhere]"
                    >
                      Evento <span className="type-code">{eventId}</span> citado
                      pelo alerta{' '}
                      <span className="type-code">
                        {alertLabels.get(alertId) ?? alertId}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
        <div className="min-w-0">
          <div className="space-y-2">
            <h3 className="type-card-title text-fg">Entidades e eventos</h3>
            <p className="type-helper text-fg-2">
              Use as setas para percorrer a lista, Home e End para ir ao início
              e ao fim, e Enter para selecionar. Tab sai da lista.
            </p>
            <div
              role="group"
              aria-label="Nós do grafo"
              className="max-h-[28rem] overflow-y-auto pr-1"
            >
              <NodeList graph={graph} selectedId={selectedId} onPick={onPick} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
