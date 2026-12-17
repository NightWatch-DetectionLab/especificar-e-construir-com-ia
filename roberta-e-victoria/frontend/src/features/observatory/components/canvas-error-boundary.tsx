import { Component, type ReactNode } from 'react'

export interface CanvasErrorBoundaryProps {
  children: ReactNode
  /** Recebe a função que limpa o erro e tenta de novo. */
  fallback: (retry: () => void) => ReactNode
  onError: () => void
}

interface BoundaryState {
  failed: boolean
}

/**
 * Isola falhas do canvas (erro ao importar a biblioteca sob demanda, contexto
 * 2D indisponível ou exceção de renderização) para a leitura alternativa seguir
 * funcionando. Só captura erros de renderização e de efeitos do React.
 */
export class CanvasErrorBoundary extends Component<
  CanvasErrorBoundaryProps,
  BoundaryState
> {
  state: BoundaryState = { failed: false }

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true }
  }

  componentDidCatch(): void {
    this.props.onError()
  }

  private retry = () => this.setState({ failed: false })

  render(): ReactNode {
    return this.state.failed
      ? this.props.fallback(this.retry)
      : this.props.children
  }
}
