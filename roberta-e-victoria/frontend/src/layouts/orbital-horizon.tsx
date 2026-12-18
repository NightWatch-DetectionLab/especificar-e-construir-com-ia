import { useEffect, useRef, type CSSProperties } from 'react'

/*
  Horizonte Orbital: grafismo decorativo da base da sidebar. A sidebar é uma
  janela de observação de um sistema orbital maior; o mesmo palco (228 x 280 px,
  ancorado na base e centrado) aparece inteiro na sidebar expandida e como um
  recorte central na recolhida, sem remontar nada: os corpos continuam a mesma
  animação ao recolher e expandir.

  Geometria: as órbitas são as do universo visual oficial (elipses de razão
  ~2,35:1 inclinadas -22,5°, traço contínuo, pontilhado e tracejado), só que
  maiores que o palco, de modo que os limites laterais e inferior as recortam.
  As trajetórias são estáticas (SVG). Os corpos são elementos HTML
  animados por CSS no compositor (uma rotação por corpo): nenhum estado React por quadro,
  e o `prefers-reduced-motion` devolve a composição estática, com cada corpo na
  sua fase (ver orbital-horizon.css).
*/

/** Centro comum das órbitas, no sistema do palco (abaixo da base visível). */
const CX = 140
const CY = 240
const TILT = -22.5
const RATIO = 2.35

interface Orbit {
  readonly rx: number
  readonly stroke: string
  readonly opacity: number
  readonly dash?: string
}

const ORBITS: readonly Orbit[] = [
  { rx: 190, stroke: 'var(--nav-text-2)', opacity: 0.4 },
  { rx: 250, stroke: 'var(--orbital-violet)', opacity: 0.6, dash: '2 7' },
  { rx: 320, stroke: 'var(--nav-icon)', opacity: 0.42, dash: '16 10' },
  { rx: 400, stroke: 'var(--nav-text-2)', opacity: 0.3 },
  { rx: 490, stroke: 'var(--orbital-violet)', opacity: 0.4, dash: '2 7' },
]

interface Body {
  readonly orbit: number
  /** Diâmetro em px. */
  readonly size: number
  readonly color: string
  readonly opacity: number
  /** Duração de uma volta, em segundos. */
  readonly period: number
  /** Posição inicial na órbita, de 0 a 1 (também é a pose da composição estática). */
  readonly phase: number
  readonly reverse?: boolean
}

const BODIES: readonly Body[] = [
  {
    orbit: 1,
    size: 3,
    color: 'var(--nav-text)',
    opacity: 0.85,
    period: 442,
    phase: 0.64,
    reverse: true,
  },
  {
    orbit: 0,
    size: 2.5,
    color: 'var(--nav-text-2)',
    opacity: 0.7,
    period: 175,
    phase: 0.05,
    reverse: true,
  },
  {
    orbit: 0,
    size: 2,
    color: 'var(--nav-icon)',
    opacity: 0.6,
    period: 223,
    phase: 0.21,
  },
  {
    orbit: 1,
    size: 3.5,
    color: 'var(--nav-text)',
    opacity: 0.8,
    period: 190,
    phase: 0.06,
  },
  {
    orbit: 0,
    size: 2,
    color: 'var(--nav-text-2)',
    opacity: 0.55,
    period: 70,
    phase: 0.99,
  },
  {
    orbit: 2,
    size: 2.5,
    color: 'var(--nav-text)',
    opacity: 0.75,
    period: 284,
    phase: 0.09,
  },
  {
    orbit: 0,
    size: 3,
    color: 'var(--nav-text-2)',
    opacity: 0.65,
    period: 190,
    phase: 0.99,
  },
  {
    orbit: 0,
    size: 2,
    color: 'var(--nav-icon)',
    opacity: 0.5,
    period: 79,
    phase: 0.11,
  },
  {
    orbit: 1,
    size: 3,
    color: 'var(--nav-text)',
    opacity: 0.7,
    period: 551,
    phase: 0.9,
    reverse: true,
  },
  {
    orbit: 0,
    size: 2.5,
    color: 'var(--nav-text-2)',
    opacity: 0.6,
    period: 121,
    phase: 0.93,
  },
  {
    orbit: 0,
    size: 2,
    color: 'var(--nav-text)',
    opacity: 0.5,
    period: 167,
    phase: 0.41,
  },
  {
    orbit: 3,
    size: 6,
    color: 'var(--nav-marker)',
    opacity: 1,
    period: 191,
    phase: 0.59,
    reverse: true,
  },
  {
    orbit: 0,
    size: 2.5,
    color: 'var(--nav-icon)',
    opacity: 0.6,
    period: 72,
    phase: 0.68,
    reverse: true,
  },
  {
    orbit: 2,
    size: 3,
    color: 'var(--nav-text)',
    opacity: 0.8,
    period: 116,
    phase: 0.13,
  },
  {
    orbit: 0,
    size: 2,
    color: 'var(--nav-text-2)',
    opacity: 0.5,
    period: 117,
    phase: 0.6,
  },
  {
    orbit: 2,
    size: 3.5,
    color: 'var(--nav-text)',
    opacity: 0.85,
    period: 197,
    phase: 0.56,
    reverse: true,
  },
  {
    orbit: 0,
    size: 2.5,
    color: 'var(--nav-text-2)',
    opacity: 0.6,
    period: 156,
    phase: 0.13,
  },
  {
    orbit: 1,
    size: 2,
    color: 'var(--nav-icon)',
    opacity: 0.5,
    period: 83,
    phase: 0.04,
  },
  {
    orbit: 4,
    size: 3,
    color: 'var(--nav-text)',
    opacity: 0.75,
    period: 561,
    phase: 0.02,
  },
  {
    orbit: 2,
    size: 2.5,
    color: 'var(--nav-text-2)',
    opacity: 0.65,
    period: 113,
    phase: 0.06,
    reverse: true,
  },
  {
    orbit: 1,
    size: 2,
    color: 'var(--nav-text)',
    opacity: 0.5,
    period: 231,
    phase: 0.8,
  },
  {
    orbit: 0,
    size: 3.5,
    color: 'var(--nav-text-2)',
    opacity: 0.8,
    period: 97,
    phase: 0.67,
  },
  {
    orbit: 1,
    size: 2,
    color: 'var(--nav-icon)',
    opacity: 0.5,
    period: 114,
    phase: 0.4,
  },
  {
    orbit: 0,
    size: 2.5,
    color: 'var(--nav-text)',
    opacity: 0.55,
    period: 136,
    phase: 0.65,
  },
  {
    orbit: 0,
    size: 3,
    color: 'var(--nav-text-2)',
    opacity: 0.7,
    period: 121,
    phase: 0.82,
    reverse: true,
  },
]

interface Star {
  readonly x: number
  readonly y: number
  /** Lado em px da estrela oficial. */
  readonly size: number
  readonly opacity: number
}

const STARS: readonly Star[] = [
  { x: 28, y: 132, size: 7, opacity: 0.55 },
  { x: 196, y: 108, size: 5, opacity: 0.4 },
  { x: 92, y: 168, size: 4, opacity: 0.35 },
  { x: 208, y: 204, size: 8, opacity: 0.5 },
  { x: 150, y: 142, size: 4, opacity: 0.3 },
  { x: 60, y: 238, size: 4, opacity: 0.35 },
  { x: 120, y: 262, size: 5, opacity: 0.35 },
  { x: 14, y: 196, size: 3, opacity: 0.3 },
]

/** Estrela oficial (estrela-destaque.svg), centrada na origem, lado 100. */
const STAR_PATH =
  'M0 -50 C15 3 -3 -15 50 0 C-3 15 15 -3 0 50 C-15 -3 3 15 -50 0 C3 -15 -15 3 0 -50Z'

export interface OrbitalHorizonProps {
  collapsed: boolean
}

export function OrbitalHorizon({ collapsed }: OrbitalHorizonProps) {
  const stage = useRef<HTMLDivElement>(null)

  // Com a aba oculta o navegador já não desenha os quadros; pausar também
  // preserva a fase e evita trabalho ao voltar. Atributo no DOM, sem estado.
  useEffect(() => {
    const node = stage.current
    if (!node) return
    const sync = () => {
      if (document.hidden) node.setAttribute('data-paused', '')
      else node.removeAttribute('data-paused')
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  return (
    <div
      aria-hidden="true"
      data-slot="nav-universe"
      data-collapsed={collapsed || undefined}
      className="pointer-events-none min-h-0 flex-[1_1_0] [container-type:size] overflow-hidden select-none"
    >
      <div ref={stage} data-slot="orbital-stage" className="orbital-stage">
        <svg
          className="orbital-arcs"
          viewBox="0 0 228 280"
          width="228"
          height="280"
          focusable="false"
        >
          <g
            transform={`rotate(${TILT} ${CX} ${CY})`}
            fill="none"
            strokeWidth="1"
          >
            {ORBITS.map((orbit) => (
              <ellipse
                key={orbit.rx}
                cx={CX}
                cy={CY}
                rx={orbit.rx}
                ry={orbit.rx / RATIO}
                stroke={orbit.stroke}
                strokeOpacity={orbit.opacity}
                strokeDasharray={orbit.dash}
              />
            ))}
          </g>
          <g fill="var(--nav-text)">
            {STARS.map((star) => (
              <path
                key={`${star.x}-${star.y}`}
                d={STAR_PATH}
                opacity={star.opacity}
                transform={`translate(${star.x} ${star.y}) scale(${star.size / 100})`}
              />
            ))}
          </g>
        </svg>
        {ORBITS.map((orbit, orbitIndex) => (
          // A faixa nasce no centro das órbitas, herda a inclinação oficial e
          // achata o eixo menor; cada corpo gira em torno do centro e a
          // contra-escala devolve o corpo ao formato redondo.
          <span
            key={orbit.rx}
            className="orbital-lane"
            style={
              {
                left: CX,
                top: CY,
                '--rx': `${orbit.rx}px`,
                '--squash': 1 / RATIO,
                '--unsquash': RATIO,
              } as CSSProperties
            }
          >
            {BODIES.filter((body) => body.orbit === orbitIndex).map(
              (body, index) => (
                <span
                  key={index}
                  className="orbital-spin"
                  data-reverse={body.reverse || undefined}
                  style={
                    {
                      '--phase': body.phase,
                      '--period': `${body.period}s`,
                      '--delay': `${-(body.reverse ? 1 - body.phase : body.phase) * body.period}s`,
                    } as CSSProperties
                  }
                >
                  <span
                    className="orbital-body"
                    style={
                      {
                        '--size': `${body.size}px`,
                        '--color': body.color,
                        opacity: body.opacity,
                      } as CSSProperties
                    }
                  />
                </span>
              ),
            )}
          </span>
        ))}
      </div>
    </div>
  )
}
