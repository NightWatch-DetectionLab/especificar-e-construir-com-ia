import { useRef, useState, type KeyboardEvent } from 'react'
import { StarMarker } from '@/components/shared/star-marker'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import type { GraphNode, NodeKind, ObservatoryGraph } from '../types'
import {
  KIND_PLURAL,
  NODE_KINDS,
  describeCounts,
  evidenceFirst,
  evidenceNote,
  nodesOfKind,
} from '../view-model'
import { ShapeIcon } from './shape-icon'

/** Quantidade de itens por tipo exibida de cada vez ("Mostrar mais"). */
export const LIST_PAGE_SIZE = 50

export interface NodeListProps {
  graph: ObservatoryGraph
  selectedId: string | null
  onPick: (nodeId: string) => void
}

function NodeButton({
  node,
  selected,
  tabStop,
  onPick,
  onFocusItem,
}: {
  node: GraphNode
  selected: boolean
  tabStop: boolean
  onPick: (nodeId: string) => void
  onFocusItem: (nodeId: string) => void
}) {
  const note = evidenceNote(node)
  return (
    <button
      type="button"
      data-node-id={node.id}
      data-evidence={node.isEvidence || undefined}
      tabIndex={tabStop ? 0 : -1}
      aria-current={selected ? 'true' : undefined}
      onClick={() => onPick(node.id)}
      onFocus={() => onFocusItem(node.id)}
      className={cn(
        'flex w-full items-start gap-2.5 rounded-md border border-l-2 p-2 text-left transition-colors duration-(--dur-fast) ease-out hover:bg-raised',
        selected
          ? 'border-border-strong border-l-primary bg-accent-soft'
          : 'border-border bg-card',
      )}
    >
      <ShapeIcon kind={node.kind} tile className="mt-0.5" />
      <span className="min-w-0 flex-1">
        <span className="type-code block text-fg [overflow-wrap:anywhere]">
          {node.label}
        </span>
        <span className="type-helper block text-fg-2">
          {describeCounts(node)}
        </span>
        {note ? (
          <span className="type-helper mt-0.5 inline-flex items-center gap-1 text-fg">
            <span className="inline-grid size-4 place-items-center rounded-sm bg-nav-bg text-nav-marker">
              <StarMarker className="size-2.5" />
            </span>
            {note}
          </span>
        ) : null}
        {selected ? <span className="sr-only"> (selecionado)</span> : null}
      </span>
    </button>
  )
}

/*
  Alternativa em texto ao canvas: lista de todos os nós exibidos, por tipo,
  navegável por teclado com um único ponto de tabulação (tabindex móvel):
  setas, Home e End movem o foco; Enter ou Espaço selecionam. Tab sai da lista
  (sem armadilha de foco). Selecionar não move o foco.
*/
export function NodeList({ graph, selectedId, onPick }: NodeListProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [focusId, setFocusId] = useState<string | null>(null)
  const [shown, setShown] = useState<Partial<Record<NodeKind, number>>>({})

  const sections = NODE_KINDS.map((kind) => {
    const nodes = evidenceFirst(nodesOfKind(graph, kind))
    const selectedIndex = nodes.findIndex((node) => node.id === selectedId)
    const limit = Math.max(shown[kind] ?? LIST_PAGE_SIZE, selectedIndex + 1)
    return { kind, nodes, visible: nodes.slice(0, limit) }
  }).filter((section) => section.nodes.length > 0)

  const visibleIds = sections.flatMap((section) =>
    section.visible.map((node) => node.id),
  )
  const tabStopId =
    focusId !== null && visibleIds.includes(focusId)
      ? focusId
      : selectedId !== null && visibleIds.includes(selectedId)
        ? selectedId
        : (visibleIds[0] ?? null)

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End']
    if (!keys.includes(event.key)) return
    const root = rootRef.current
    if (!root) return
    const items = [...root.querySelectorAll<HTMLElement>('[data-node-id]')]
    const current = items.findIndex((item) => item === document.activeElement)
    if (current === -1) return
    event.preventDefault()
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : Math.min(
              items.length - 1,
              Math.max(0, current + (event.key === 'ArrowDown' ? 1 : -1)),
            )
    items[next]?.focus()
  }

  if (sections.length === 0) {
    return (
      <p className="type-body text-fg-2">
        Nenhum nó corresponde aos filtros atuais.
      </p>
    )
  }

  return (
    <div
      ref={rootRef}
      data-slot="node-list"
      onKeyDown={move}
      className="space-y-4"
    >
      {sections.map(({ kind, nodes, visible }) => {
        const headingId = `observatory-list-${kind}`
        const remaining = nodes.length - visible.length
        return (
          <section key={kind} aria-labelledby={headingId} className="space-y-2">
            <h4 id={headingId} className="type-card-title text-fg">
              {KIND_PLURAL[kind]} ({nodes.length})
            </h4>
            <ul aria-label={KIND_PLURAL[kind]} className="space-y-1.5">
              {visible.map((node) => (
                <li key={node.id}>
                  <NodeButton
                    node={node}
                    selected={node.id === selectedId}
                    tabStop={node.id === tabStopId}
                    onPick={onPick}
                    onFocusItem={setFocusId}
                  />
                </li>
              ))}
            </ul>
            {remaining > 0 ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setShown({
                    ...shown,
                    [kind]: visible.length + LIST_PAGE_SIZE,
                  })
                }
              >
                Mostrar mais {KIND_PLURAL[kind].toLowerCase()} (
                {Math.min(remaining, LIST_PAGE_SIZE)} de {remaining})
              </Button>
            ) : null}
          </section>
        )
      })}
    </div>
  )
}
