/** Comandos imperativos do canvas, expostos sem vazar a biblioteca de grafos. */
export interface CanvasController {
  /** Ajusta o enquadramento aos nós visíveis (com padding proporcional). */
  zoomToFit: () => void
  /**
   * Centraliza um nó pelo ID, mantendo o zoom atual (com um piso confortável,
   * sem exagerar a aproximação). Sem efeito se o nó não tem posição.
   */
  centerOn: (nodeId: string) => void
  /** Multiplica o zoom atual, mantendo o centro (1,4 aproxima; 1/1,4 afasta). */
  zoomBy: (factor: number) => void
  /** Zoom atual da câmera; `null` quando o canvas ainda não existe. */
  getZoom: () => number | null
}

/** Estado de carregamento do canvas, para a interface informar e desabilitar. */
export type CanvasStatus = 'loading' | 'ready' | 'error'

/**
 * Transformação atual da câmera: centro (x, y, em coordenadas do mundo) e zoom
 * (k). É tudo o que a camada atmosférica precisa saber da câmera.
 */
export interface CameraTransform {
  readonly x: number
  readonly y: number
  readonly k: number
}

/**
 * Canal imperativo e leve entre a câmera do canvas de dados e a camada
 * atmosférica. Não é estado do React: `publish` atualiza o valor e avisa os
 * ouvintes de forma síncrona, sem renderizar nada. `current` é sempre o valor
 * mais recente (o mesmo objeto, mutado), então quem o lê não deve guardá-lo.
 */
export interface CameraChannel {
  readonly current: CameraTransform
  publish: (next: CameraTransform) => void
  subscribe: (listener: () => void) => () => void
}
