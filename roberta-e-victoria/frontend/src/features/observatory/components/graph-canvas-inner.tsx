import ForceGraph, {
  type ForceGraphMethods,
  type LinkObject,
  type NodeObject,
} from 'react-force-graph-2d'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  MAX_FIT_ZOOM,
  MOVE_MS,
  boundsCenter,
  centerZoom,
  clampCenter,
  fitPadding,
  fitZoom,
  zoomLimits,
} from '../camera'
import {
  paintBackdrop,
  viewOf,
  type BackdropContext,
} from '../canvas-backdrops'
import type { CameraChannel, CanvasController } from '../canvas-types'
import type { CanvasPalette } from '../canvas-palette'
import {
  paintLink,
  paintNode,
  paintPointerArea,
  paintSelectionRings,
  type PaintNode,
  type PaintState,
} from '../canvas-draw'
import { paintLabels, planLabels } from '../canvas-labels'
import { MotionController } from '../canvas-motion'
import type {
  CanvasLinkData,
  CanvasNodeData,
  ForceData,
  Highlight,
} from '../graph-data'
import { boundsOf, extendLayout, fitRadius, type StableLayout } from '../layout'
import { loadStarSprite } from '../star-sprite'

/*
  Único módulo que importa `react-force-graph-2d`; carregado sob demanda por
  graph-canvas.tsx (React.lazy), portanto fora do bundle inicial.

  A biblioteca só desenha e cuida de pan, zoom, cliques e hover. Não há simulação de
  forças: as posições vêm de `layout.ts`, são calculadas antes de pintar e
  entregues como posições fixas (`fx`/`fy`), com `warmupTicks` e `cooldownTicks`
  em 0. Por isso não há movimento contínuo, nem em movimento reduzido, e nenhum
  motor para "terminar" (não há `onEngineStop`). Os nós não são arrastáveis: a
  câmera (pan pelo fundo, roda ou pinça para zoom) é separada das entidades.
  Os rótulos de dica (tooltip) ficam desligados porque a biblioteca os
  interpretaria como HTML: dados do lote são sempre texto puro, e o canvas só
  usa fillText.

  Motion Design (`canvas-motion.ts`): um `MotionController` por canvas guarda a
  interpolação de revelação, hover, esmaecimento, conexões acesas e anéis de
  seleção; o desenho só lê valores dele (`paintState.motion`). A revelação das
  constelações começa logo depois do enquadramento (`fit(0)` e então
  `startReveal`), nunca antes. Repintura: com `autoPauseRedraw` a biblioteca só
  repinta sob interação; enquanto o controlador tem algo animando (e durante a
  órbita da seleção) ele avisa `onActiveChange(true)` e aqui o `autoPauseRedraw`
  vira `false`; ao estabilizar, volta a `true` e o canvas repinta só sob
  interação. Com movimento reduzido o controlador nunca agenda quadros.

  Fundo: este canvas é transparente. O campo azul-noite, os brilhos e as
  estrelas vivem numa camada irmã atrás (`atmosphere-layer.tsx`), com laço
  próprio; aqui só ficam a retícula, os anéis e as órbitas em coordenadas de
  mundo (`paintBackdrop`), alinhados ao grafo. A câmera chega à camada por
  `cameraChannel` (só a transformação, em `onZoom`), sem estado do React.

  Enquadramento (`zoomToFit`): só depois de o contêiner ter dimensões reais
  (`measured`, vindas do ResizeObserver) e de existirem posições; de novo apenas
  quando o conjunto de dados muda (`datasetKey`, ou o universo de nós cresce) ou
  na primeira medição. Troca de tema, de seleção e de filtros nunca reenquadra.
  Ao redimensionar, o centro da câmera é preservado pela biblioteca; sem gesto
  do usuário, o enquadramento é refeito com suavidade.
*/

type Methods = ForceGraphMethods<
  NodeObject<CanvasNodeData>,
  LinkObject<CanvasNodeData, CanvasLinkData>
>

export interface GraphCanvasInnerProps {
  data: ForceData
  width: number
  height: number
  /** As dimensões vêm de uma medição real (não do valor de reserva). */
  measured: boolean
  palette: CanvasPalette
  highlight: Highlight | null
  selectedId: string | null
  reducedMotion: boolean
  /** Transições de câmera e animações decorativas permitidas. */
  animate: boolean
  /**
   * Movimento ambiente permitido (botão "Movimento do fundo"). Aqui só governa a
   * rotação dos anéis de seleção: desligado, os anéis ficam estáticos.
   */
  ambientMotion?: boolean
  /** Recebe a transformação da câmera (centro e zoom) para a camada atmosférica. */
  cameraChannel: CameraChannel
  /** Muda quando os dados passam a ser de outra execução. */
  datasetKey: string | number | null
  onPickNode: (nodeId: string) => void
  onClearSelection?: () => void
  controllerRef: { current: CanvasController | null }
  onReady: () => void
}

interface CameraState {
  generation: number
  datasetKey: string | number | null | undefined
  size: string
  /** O usuário (ou "centralizar"/zoom) já mexeu na câmera deste conjunto. */
  moved: boolean
  /** Um gesto de pan/zoom do usuário está em andamento. */
  armed: boolean
}

const NO_LABEL = () => ''
const REPLACE = () => 'replace'
/** Cursor de ponteiro só sobre nós (o fundo tem clique, mas não é "clicável"). */
const POINTER_ON_NODES = (target: unknown) => target !== undefined
const ORIGIN = { x: 0, y: 0 }
/* Fundo transparente: o campo, os brilhos e as estrelas vêm da camada atmosférica atrás. */
const TRANSPARENT = 'transparent'
/** Raio de enquadramento usado por `zoomToFit` (`nodeRelSize` 1, `nodeVal` = r²). */
const fitNodeVal = (node: NodeObject<CanvasNodeData>) => fitRadius(node) ** 2

export default function GraphCanvasInner({
  data,
  width,
  height,
  measured,
  palette,
  highlight,
  selectedId,
  reducedMotion,
  animate,
  ambientMotion = true,
  cameraChannel,
  datasetKey,
  onPickNode,
  onClearSelection,
  controllerRef,
  onReady,
}: GraphCanvasInnerProps) {
  const graphRef = useRef<Methods | undefined>(undefined)
  const camera = useRef<CameraState>({
    generation: 0,
    datasetKey: undefined,
    size: '',
    moved: false,
    armed: false,
  })
  const [star, setStar] = useState<CanvasImageSource | null>(null)
  const motionOn = animate && !reducedMotion
  const move = motionOn ? MOVE_MS : 0
  // `live`: o laço de animação está ligado (a biblioteca repinta a cada quadro).
  const [live, setLive] = useState(false)
  // Sem animação, o hover muda este contador para pedir um único quadro.
  const [revision, setRevision] = useState(0)
  // Um quadro sob pedido (a biblioteca só repinta sob interação): usado pela
  // órbita da seleção, a no máximo 30 por segundo (ver `canvas-motion.ts`).
  const requestFrame = useCallback(() => {
    const graph = graphRef.current
    const center = graph?.centerAt()
    if (graph && center) graph.centerAt(center.x, center.y)
  }, [])
  const motion = useMemo(
    () =>
      new MotionController({
        animate: motionOn,
        onActiveChange: setLive,
        onInstantChange: () => setRevision((current) => current + 1),
      }),
    [motionOn],
  )
  useEffect(() => () => motion.dispose(), [motion])
  useEffect(() => {
    motion.setOrbitFrame(requestFrame)
    return () => motion.setOrbitFrame(undefined)
  }, [motion, requestFrame])
  // Rotação dos anéis: some com o movimento de fundo desligado (anéis estáticos).
  useEffect(() => {
    motion.setOrbit(ambientMotion)
  }, [motion, ambientMotion])

  useEffect(() => {
    let active = true
    void loadStarSprite(palette.marker).then((sprite) => {
      if (active) setStar(sprite)
    })
    return () => {
      active = false
    }
  }, [palette.marker])

  /* Posições: calculadas uma vez por universo de nós e preservadas quando os
     filtros só ocultam nós (ver `extendLayout`). */
  const [stable, setStable] = useState<StableLayout>(() =>
    extendLayout(null, datasetKey, data),
  )
  const layout = extendLayout(stable, datasetKey, data)
  if (layout !== stable) setStable(layout)

  const graphData = useMemo(() => {
    const ids = new Set(data.nodes.map((node) => node.id))
    return {
      nodes: data.nodes.map((node) => {
        const at = layout.positions.get(node.id) ?? ORIGIN
        return { ...node, x: at.x, y: at.y, fx: at.x, fy: at.y }
      }),
      links: data.links
        .filter((link) => ids.has(link.source) && ids.has(link.target))
        .map((link) => ({ ...link })),
    }
  }, [data, layout.positions])

  const visibleIds = useMemo(
    () => new Set(data.nodes.map((node) => node.id)),
    [data.nodes],
  )
  const visibleBounds = useMemo(
    () => boundsOf(layout.positions, data.nodes, fitRadius),
    [layout.positions, data.nodes],
  )
  const limits = useMemo(
    () => zoomLimits(layout.bounds, width, height),
    [layout.bounds, width, height],
  )

  const paintState = useMemo<PaintState>(
    () => ({
      palette,
      highlight,
      selectedId,
      star,
      animate: motionOn,
      motion,
      revision,
      clusterOf: layout.clusterOf,
    }),
    [
      palette,
      highlight,
      selectedId,
      star,
      motionOn,
      motion,
      revision,
      layout.clusterOf,
    ],
  )

  const nodesById = useMemo(
    () =>
      new Map<string, PaintNode>(
        graphData.nodes.map((node) => [node.id, node]),
      ),
    [graphData.nodes],
  )
  const backdropContext = useMemo<BackdropContext>(() => {
    const bounds = layout.bounds
    return {
      width,
      height,
      worldRadius:
        bounds === null
          ? 420
          : Math.hypot(
              Math.max(Math.abs(bounds.minX), Math.abs(bounds.maxX)),
              Math.max(Math.abs(bounds.minY), Math.abs(bounds.maxY)),
            ),
    }
  }, [layout.bounds, width, height])

  // Antes do enquadramento (declarado antes dele): o controlador conhece os
  // nós e a seleção antes de qualquer quadro, então nada aparece fora de lugar.
  useLayoutEffect(() => {
    motion.setGraph({
      nodeIds: data.nodes.map((node) => node.id),
      links: data.links.filter(
        (link) => visibleIds.has(link.source) && visibleIds.has(link.target),
      ),
      constellationOf: layout.constellationOf,
    })
    motion.setSelection(selectedId, highlight)
  }, [motion, data, visibleIds, layout.constellationOf, selectedId, highlight])
  // Troca do controlador com a câmera já enquadrada: revela imediatamente.
  useLayoutEffect(() => {
    if (camera.current.generation > 0) motion.startReveal()
  }, [motion])

  /* Enquadra os nós visíveis; poucos nós não viram um zoom exagerado. */
  const fit = useCallback(
    (duration: number) => {
      const graph = graphRef.current
      if (!graph || visibleBounds === null) return
      const padding = fitPadding(width, height)
      if (fitZoom(visibleBounds, width, height, padding) <= MAX_FIT_ZOOM) {
        graph.zoomToFit(duration, padding)
        return
      }
      const center = boundsCenter(visibleBounds)
      graph.centerAt(center.x, center.y, duration)
      graph.zoom(MAX_FIT_ZOOM, duration)
    },
    [visibleBounds, width, height],
  )

  // Antes da pintura: o primeiro quadro já sai enquadrado.
  useLayoutEffect(() => {
    if (!measured) return
    const state = camera.current
    const size = `${width}x${height}`
    if (
      state.generation !== layout.generation ||
      state.datasetKey !== datasetKey
    ) {
      const fresh = state.generation === 0 || state.datasetKey !== datasetKey
      state.generation = layout.generation
      state.datasetKey = datasetKey
      state.size = size
      if (fresh || !state.moved) {
        state.moved = false
        fit(0)
      }
      // Enquadrar, depois revelar (a câmera já está no lugar neste ponto).
      if (fresh) motion.startReveal()
      return
    }
    if (state.size !== size) {
      state.size = size
      if (!state.moved) fit(move)
    }
  }, [
    measured,
    width,
    height,
    layout.generation,
    datasetKey,
    fit,
    move,
    motion,
  ])

  useEffect(() => {
    controllerRef.current = {
      zoomToFit: () => {
        camera.current.moved = false
        fit(move)
      },
      zoomBy: (factor) => {
        const graph = graphRef.current
        const current = graph?.zoom()
        if (!graph || typeof current !== 'number') return
        camera.current.moved = true
        graph.zoom(current * factor, move)
      },
      centerOn: (nodeId) => {
        const graph = graphRef.current
        const at = layout.positions.get(nodeId)
        if (!graph || !at || !visibleIds.has(nodeId)) return
        camera.current.moved = true
        const current = graph.zoom()
        graph.centerAt(at.x, at.y, move)
        if (typeof current === 'number') {
          const target = centerZoom(current, limits.max)
          if (target !== current) graph.zoom(target, move)
        }
      },
      getZoom: () => {
        const current = graphRef.current?.zoom()
        return typeof current === 'number' ? current : null
      },
    }
    onReady()
    return () => {
      controllerRef.current = null
    }
  }, [
    controllerRef,
    fit,
    layout.positions,
    limits.max,
    move,
    onReady,
    visibleIds,
  ])

  // Com `autoPauseRedraw` o canvas só repinta ao interagir; mudar destaque,
  // seleção, tema ou filtros pede um quadro sem alterar a câmera.
  useEffect(() => {
    const graph = graphRef.current
    const center = graph?.centerAt()
    if (graph && center) graph.centerAt(center.x, center.y)
  }, [paintState, graphData])

  /* Gestos do usuário: marcam a câmera como "mexida" (não reenquadra ao
     redimensionar) e, ao soltar, trazem o centro de volta para perto da carta. */
  const arm = useCallback(() => {
    camera.current.armed = true
  }, [])
  // Só o botão principal (ou o toque) inicia pan; os demais não geram gesto.
  const armPointer = useCallback(
    (event: { button: number }) => {
      if (event.button === 0) arm()
    },
    [arm],
  )
  const handleZoom = useCallback(
    (transform: { k: number; x: number; y: number }) => {
      if (camera.current.armed) camera.current.moved = true
      // Só a transformação vai à camada atmosférica: sem estado do React.
      cameraChannel.publish({
        x: transform.x,
        y: transform.y,
        k: transform.k,
      })
    },
    [cameraChannel],
  )
  const handleZoomEnd = useCallback(
    (transform: { k: number; x: number; y: number }) => {
      const state = camera.current
      if (!state.armed) return
      state.armed = false
      if (layout.bounds === null) return
      // A biblioteca informa o centro da câmera (coordenadas do grafo) em x e y.
      const target = clampCenter(
        { x: transform.x, y: transform.y },
        layout.bounds,
      )
      if (target) graphRef.current?.centerAt(target.x, target.y, move)
    },
    [layout.bounds, move],
  )

  const drawNode = useCallback(
    (
      node: NodeObject<CanvasNodeData>,
      ctx: CanvasRenderingContext2D,
      scale: number,
    ) => paintNode(node, ctx, scale, paintState),
    [paintState],
  )
  const drawLink = useCallback(
    (
      link: LinkObject<CanvasNodeData, CanvasLinkData>,
      ctx: CanvasRenderingContext2D,
      scale: number,
    ) => paintLink(link, ctx, scale, paintState),
    [paintState],
  )
  const drawFramePre = useCallback(
    (ctx: CanvasRenderingContext2D, scale: number) => {
      motion.beginFrame()
      paintBackdrop(ctx, scale, palette, backdropContext)
    },
    [motion, palette, backdropContext],
  )
  // Por cima de relações e nós: anéis de seleção e, por último, os rótulos
  // (planejados com prioridade e sem colisões).
  const drawFramePost = useCallback(
    (ctx: CanvasRenderingContext2D, scale: number) => {
      paintSelectionRings(ctx, scale, nodesById, paintState)
      const labels = planLabels(graphData.nodes, {
        scale,
        selectedId,
        highlight,
        motion,
        viewport: viewOf(ctx, scale, backdropContext),
      })
      paintLabels(ctx, scale, palette, labels)
    },
    [
      nodesById,
      paintState,
      graphData.nodes,
      selectedId,
      highlight,
      motion,
      backdropContext,
      palette,
    ],
  )
  const handleHover = useCallback(
    (node: NodeObject<CanvasNodeData> | null) =>
      motion.setHover(node ? String(node.id) : null),
    [motion],
  )
  const handlePick = useCallback(
    (node: NodeObject<CanvasNodeData>) => onPickNode(String(node.id)),
    [onPickNode],
  )
  const handleBackground = useCallback(
    () => onClearSelection?.(),
    [onClearSelection],
  )

  return (
    <div
      data-slot="observatory-canvas-surface"
      className="size-full"
      onPointerDownCapture={armPointer}
      onWheelCapture={arm}
    >
      <ForceGraph<CanvasNodeData, CanvasLinkData>
        ref={graphRef}
        graphData={graphData}
        width={width}
        height={height}
        backgroundColor={TRANSPARENT}
        minZoom={limits.min}
        maxZoom={limits.max}
        nodeId="id"
        nodeRelSize={1}
        nodeVal={fitNodeVal}
        nodeLabel={NO_LABEL}
        linkLabel={NO_LABEL}
        nodeCanvasObjectMode={REPLACE}
        nodeCanvasObject={drawNode}
        nodePointerAreaPaint={paintPointerArea}
        linkCanvasObjectMode={REPLACE}
        linkCanvasObject={drawLink}
        linkDirectionalParticles={0}
        onRenderFramePre={drawFramePre}
        onRenderFramePost={drawFramePost}
        autoPauseRedraw={!live}
        showPointerCursor={POINTER_ON_NODES}
        onNodeHover={handleHover}
        warmupTicks={0}
        cooldownTicks={0}
        cooldownTime={0}
        enableNodeDrag={false}
        enablePanInteraction={true}
        enableZoomInteraction={true}
        onZoom={handleZoom}
        onZoomEnd={handleZoomEnd}
        onNodeClick={handlePick}
        onBackgroundClick={handleBackground}
      />
    </div>
  )
}
