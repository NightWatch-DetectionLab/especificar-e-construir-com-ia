import { describe, expect, it, vi } from 'vitest'
import {
  MOTION,
  MotionController,
  animEnd,
  animValue,
  cubicBezier,
  easeOut,
  easeStandard,
  orbitAngle,
  retarget,
  staticMotion,
  type Anim,
  type VisibilitySource,
} from '@/features/observatory/canvas-motion'
import { manualTime } from './observatory-canvas-helpers'

/* Funções puras e controlador de Motion do canvas: tudo com relógio e agenda injetados. */

const GRAPH = {
  nodeIds: ['alert:1', 'event:a', 'event:b', 'ip:1', 'ip:far'],
  links: [
    { id: 'l1', source: 'alert:1', target: 'event:a' },
    { id: 'l2', source: 'alert:1', target: 'event:b' },
    { id: 'l3', source: 'event:a', target: 'ip:1' },
    { id: 'l4', source: 'ip:far', target: 'ip:1' },
  ],
  constellationOf: new Map([
    ['alert:1', 0],
    ['event:a', 0],
    ['event:b', 0],
    ['ip:1', 0],
    ['ip:far', 3],
  ]),
}

const HIGHLIGHT = {
  nodeIds: new Set(['alert:1', 'event:a', 'event:b', 'ip:1']),
  edgeIds: new Set(['l1', 'l2', 'l3']),
}

/** Aba controlável: o teste a oculta e a mostra e dispara o aviso. */
function tab() {
  let hidden = false
  const listeners = new Set<() => void>()
  const source: VisibilitySource = {
    hidden: () => hidden,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return {
    source,
    listeners: () => listeners.size,
    set(value: boolean) {
      hidden = value
      for (const listener of [...listeners]) listener()
    },
  }
}

function controller(animate = true, visibility?: VisibilitySource) {
  const time = manualTime()
  const onActiveChange = vi.fn()
  const onInstantChange = vi.fn()
  const onOrbitFrame = vi.fn()
  const motion = new MotionController({
    animate,
    clock: time.clock,
    scheduler: time.scheduler,
    onActiveChange,
    onInstantChange,
    onOrbitFrame,
    visibility,
  })
  motion.setGraph(GRAPH)
  return { motion, time, onActiveChange, onInstantChange, onOrbitFrame }
}

describe('canvas-motion · easing', () => {
  it('cubic-bezier tem extremos fixos e é monótona nas curvas do DS', () => {
    for (const ease of [easeStandard, easeOut]) {
      expect(ease(0)).toBe(0)
      expect(ease(1)).toBe(1)
      let previous = 0
      for (let i = 1; i <= 20; i += 1) {
        const value = ease(i / 20)
        expect(value).toBeGreaterThanOrEqual(previous)
        previous = value
      }
    }
    // Saída rápida e chegada suave: a 25% do tempo já passou de 25% do valor.
    expect(easeStandard(0.25)).toBeGreaterThan(0.25)
    expect(easeOut(0.5)).toBeGreaterThan(0.5)
  })

  it('cubic-bezier(0,0,1,1) é linear e fora de [0,1] é limitada', () => {
    const line = cubicBezier(0, 0, 1, 1)
    expect(line(0.3)).toBeCloseTo(0.3, 4)
    expect(line(-2)).toBe(0)
    expect(line(5)).toBe(1)
  })
})

describe('canvas-motion · interpolação', () => {
  const anim: Anim = {
    from: 0,
    to: 10,
    start: 100,
    delay: 50,
    duration: 100,
    ease: (t) => t,
  }

  it('respeita atraso, duração e extremos', () => {
    expect(animValue(anim, 0)).toBe(0)
    expect(animValue(anim, 149)).toBe(0)
    expect(animValue(anim, 200)).toBeCloseTo(5)
    expect(animValue(anim, 250)).toBe(10)
    expect(animValue(anim, 9999)).toBe(10)
    expect(animEnd(anim)).toBe(250)
  })

  it('duração 0 vai direto ao final', () => {
    expect(animValue({ ...anim, duration: 0 }, 0)).toBe(10)
  })

  it('retarget parte do valor visível, sem salto', () => {
    const next = retarget(anim, 0, 0, 200, { duration: 100, ease: (t) => t })
    expect(next.from).toBeCloseTo(5)
    expect(animValue(next, 200)).toBeCloseTo(5)
    expect(animValue(next, 300)).toBe(0)
  })

  it('o ângulo orbital cresce no tempo e o sinal do período é o sentido', () => {
    expect(orbitAngle(0, 1000)).toBe(0)
    expect(orbitAngle(500, 1000)).toBeCloseTo(Math.PI)
    expect(orbitAngle(500, -1000)).toBeCloseTo(-Math.PI)
    expect(orbitAngle(0, 1000, 1)).toBe(1)
  })
})

describe('canvas-motion · estado estático (valores finais)', () => {
  it('sem seleção nada é esmaecido nem aceso', () => {
    const sample = staticMotion(null, null)
    expect(sample.dim('x')).toBe(0)
    expect(sample.edgeLit('x')).toBe(0)
    expect(sample.focus()).toBe(0)
    expect(sample.ringId()).toBeNull()
    expect(sample.ringAmount()).toBe(0)
    expect(sample.reveal('x')).toBe(1)
    expect(sample.animated).toBe(false)
  })

  it('com seleção esmaece quem não pertence ao destaque e acende as relações', () => {
    const sample = staticMotion(HIGHLIGHT, 'alert:1', 'event:a')
    expect(sample.dim('ip:far')).toBe(1)
    expect(sample.dim('event:a')).toBe(0)
    expect(sample.edgeLit('l1')).toBe(1)
    expect(sample.edgeLit('l4')).toBe(0)
    expect(sample.focus()).toBe(1)
    expect(sample.ringId()).toBe('alert:1')
    expect(sample.ringAmount()).toBe(1)
    expect(sample.hover('event:a')).toBe(1)
    expect(sample.hover('event:b')).toBe(0)
    // Anéis estáticos: a fase não depende do tempo.
    expect(sample.orbitPhase(0)).toBe(sample.orbitPhase(0))
  })
})

describe('canvas-motion · revelação', () => {
  it('nada aparece antes de startReveal (enquadrar, depois revelar)', () => {
    const { motion, time } = controller()
    time.set(1000)
    motion.beginFrame()
    expect(motion.reveal('alert:1')).toBe(0)
    expect(motion.edgeReveal('alert:1', 'event:a')).toBe(0)
    expect(time.requested()).toBe(0)
  })

  it('revela por constelação, em ordem estável, em 600 a 900 ms no total', () => {
    const { motion, time } = controller()
    motion.startReveal()
    const at = (ms: number, id: string) => {
      time.set(ms)
      motion.beginFrame()
      return motion.reveal(id)
    }
    expect(at(0, 'alert:1')).toBe(0)
    const early = at(200, 'alert:1')
    expect(early).toBeGreaterThan(0)
    expect(early).toBeLessThan(1)
    // A constelação mais afastada na ordem começa depois.
    expect(at(200, 'ip:far')).toBe(0)
    expect(at(MOTION.revealMs, 'alert:1')).toBe(1)
    const total = MOTION.revealMs + MOTION.revealSpreadMs
    expect(total).toBeGreaterThanOrEqual(600)
    expect(total).toBeLessThanOrEqual(900)
    expect(at(total, 'ip:far')).toBe(1)
    // A aresta só aparece com os dois extremos.
    expect(motion.edgeReveal('ip:far', 'ip:1')).toBe(1)
  })

  it('o laço roda só até estabilizar e então para (sem quadros pendentes)', () => {
    const { motion, time, onActiveChange } = controller()
    motion.startReveal()
    expect(onActiveChange).toHaveBeenLastCalledWith(true)
    expect(time.pending()).toBe(1)
    const frames = time.runUntilIdle()
    expect(frames).toBeGreaterThan(10)
    expect(frames).toBeLessThan(80)
    expect(onActiveChange).toHaveBeenLastCalledWith(false)
    expect(onActiveChange.mock.calls.map((c) => c[0])).toEqual([true, false])
    expect(time.pending()).toBe(0)
    expect(motion.isRunning).toBe(false)
    // O quadro final já tem o valor final.
    motion.beginFrame()
    expect(motion.reveal('ip:far')).toBe(1)
  })
})

describe('canvas-motion · hover', () => {
  it('anima em 120 a 160 ms e volta ao sair', () => {
    const { motion, time } = controller()
    expect(MOTION.hoverMs).toBeGreaterThanOrEqual(120)
    expect(MOTION.hoverMs).toBeLessThanOrEqual(160)
    motion.setHover('alert:1')
    const sample = (ms: number) => {
      time.set(ms)
      motion.beginFrame()
      return motion.hover('alert:1')
    }
    expect(sample(0)).toBe(0)
    expect(sample(70)).toBeGreaterThan(0)
    expect(sample(70)).toBeLessThan(1)
    expect(sample(MOTION.hoverMs)).toBe(1)
    time.set(200)
    motion.setHover(null)
    expect(motion.hoveredId).toBeNull()
    expect(sample(200)).toBe(1)
    expect(sample(260)).toBeLessThan(1)
    expect(sample(200 + MOTION.hoverMs)).toBe(0)
  })

  it('o mesmo alvo não reinicia a interpolação', () => {
    const { motion, time } = controller()
    motion.setHover('alert:1')
    time.set(70)
    motion.beginFrame()
    const mid = motion.hover('alert:1')
    motion.setHover('alert:1')
    motion.beginFrame()
    expect(motion.hover('alert:1')).toBe(mid)
  })
})

describe('canvas-motion · seleção', () => {
  function started() {
    const env = controller()
    env.motion.startReveal()
    env.time.runUntilIdle()
    env.time.set(2000)
    return env
  }

  it('esmaece os não relacionados com transição e acende só relações reais', () => {
    const { motion, time } = started()
    motion.setSelection('alert:1', HIGHLIGHT)
    const dimAt = (ms: number, id: string) => {
      time.set(2000 + ms)
      motion.beginFrame()
      return motion.dim(id)
    }
    expect(dimAt(0, 'ip:far')).toBe(0)
    expect(dimAt(100, 'ip:far')).toBeGreaterThan(0)
    expect(dimAt(100, 'ip:far')).toBeLessThan(1)
    expect(dimAt(MOTION.focusInMs, 'ip:far')).toBe(1)
    // Relacionados nunca esmaecem.
    expect(dimAt(MOTION.focusInMs, 'event:a')).toBe(0)
    expect(dimAt(MOTION.focusInMs, 'alert:1')).toBe(0)
    // Relação fora do destaque não acende.
    expect(motion.edgeLit('l4')).toBe(0)
  })

  it('as conexões acendem escalonadas a partir do selecionado, em até 400 ms', () => {
    const { motion, time } = started()
    motion.setSelection('alert:1', HIGHLIGHT)
    const lit = (ms: number, id: string) => {
      time.set(2000 + ms)
      motion.beginFrame()
      return motion.edgeLit(id)
    }
    const span =
      MOTION.edgeMs +
      2 * MOTION.edgeDepthStepMs +
      (MOTION.edgeJitterSteps - 1) * MOTION.edgeJitterStepMs
    expect(MOTION.edgeMs).toBeGreaterThanOrEqual(240)
    expect(span).toBeLessThanOrEqual(400)
    // l1 e l2 tocam o alerta (nível 1); l3 está um salto depois (nível 2).
    expect(lit(60, 'l1')).toBeGreaterThan(0)
    expect(lit(60, 'l3')).toBe(0)
    expect(lit(MOTION.edgeDepthStepMs + MOTION.edgeMs - 1, 'l3')).toBeLessThan(
      1,
    )
    expect(lit(span, 'l1')).toBe(1)
    expect(lit(span, 'l2')).toBe(1)
    expect(lit(span, 'l3')).toBe(1)
    expect(motion.focus()).toBe(1)
  })

  it('a órbita gira enquanto selecionado e o laço não para', () => {
    const { motion, time, onActiveChange } = started()
    motion.setSelection('alert:1', HIGHLIGHT)
    expect(motion.ringId()).toBe('alert:1')
    time.runUntilIdle(300)
    expect(time.pending()).toBe(1)
    expect(motion.isRunning).toBe(true)
    expect(motion.isSettled()).toBe(false)
    const phase = (ms: number) => {
      time.set(ms)
      motion.beginFrame()
      return [motion.orbitPhase(0), motion.orbitPhase(1)]
    }
    const [a0, b0] = phase(10_000)
    const [a1, b1] = phase(12_000)
    expect(a1!).toBeGreaterThan(a0!)
    // Sentidos opostos e rotação lenta (menos de meia volta em 2 s).
    expect(b1!).toBeLessThan(b0!)
    expect(a1! - a0!).toBeLessThan(Math.PI / 2)
    // Só a órbita anima: a biblioteca volta a pausar a repintura (autoPauseRedraw)
    // e o controlador pede os quadros, a no máximo 30 por segundo.
    expect(onActiveChange).toHaveBeenLastCalledWith(false)
  })

  it('ao limpar volta suavemente, os anéis saem e o laço para', () => {
    const { motion, time, onActiveChange } = started()
    motion.setSelection('alert:1', HIGHLIGHT)
    time.set(3000)
    motion.beginFrame()
    expect(motion.dim('ip:far')).toBe(1)
    expect(motion.ringAmount()).toBe(1)
    motion.setSelection(null, null)
    time.set(3000 + MOTION.focusOutMs / 2)
    motion.beginFrame()
    expect(motion.dim('ip:far')).toBeGreaterThan(0)
    expect(motion.dim('ip:far')).toBeLessThan(1)
    expect(motion.edgeLit('l1')).toBeLessThan(1)
    expect(motion.focus()).toBeGreaterThan(0)
    time.runUntilIdle()
    motion.beginFrame()
    expect(motion.dim('ip:far')).toBe(0)
    expect(motion.edgeLit('l1')).toBe(0)
    expect(motion.focus()).toBe(0)
    expect(motion.ringAmount()).toBe(0)
    expect(onActiveChange).toHaveBeenLastCalledWith(false)
    expect(time.pending()).toBe(0)
  })

  it('trocar a seleção reaproveita o valor visível (sem saltos)', () => {
    const { motion, time } = started()
    motion.setSelection('alert:1', HIGHLIGHT)
    time.set(2000 + 100)
    motion.beginFrame()
    const mid = motion.dim('ip:far')
    motion.setSelection('event:a', {
      nodeIds: new Set(['event:a', 'alert:1']),
      edgeIds: new Set(['l1']),
    })
    motion.beginFrame()
    expect(motion.dim('ip:far')).toBeCloseTo(mid, 5)
    // ip:1 estava relacionado e agora é esmaecido: parte de 0.
    expect(motion.dim('ip:1')).toBeLessThan(0.5)
    expect(motion.ringId()).toBe('event:a')
  })

  it('selecionar de novo o mesmo nó durante a saída reacende os anéis', () => {
    const { motion, time } = started()
    motion.setSelection('alert:1', HIGHLIGHT)
    time.set(3000)
    motion.setSelection(null, null)
    time.set(3000 + MOTION.ringOutMs / 2)
    motion.setSelection('alert:1', HIGHLIGHT)
    time.set(3000 + MOTION.ringOutMs / 2 + MOTION.ringInMs)
    motion.beginFrame()
    expect(motion.ringAmount()).toBe(1)
  })
})

describe('canvas-motion · órbita condicionada ao desempenho', () => {
  function orbiting(visibility?: VisibilitySource) {
    const env = controller(true, visibility)
    env.motion.startReveal()
    env.time.runUntilIdle()
    env.time.set(2000)
    env.motion.setSelection('alert:1', HIGHLIGHT)
    // Deixa as transições da seleção terminarem; sobra só a órbita.
    for (let i = 0; i < 40; i += 1) env.time.frame(16)
    return env
  }

  it('enquanto só a órbita anima, pede no máximo 30 repinturas por segundo', () => {
    const { time, onOrbitFrame, onActiveChange, motion } = orbiting()
    expect(MOTION.orbitFrameMs).toBeGreaterThanOrEqual(1000 / 30 - 0.01)
    expect(onActiveChange).toHaveBeenLastCalledWith(false)
    expect(motion.isRunning).toBe(true)
    onOrbitFrame.mockClear()
    for (let i = 0; i < 125; i += 1) time.frame(8) // 1000 ms em quadros de 8 ms
    expect(onOrbitFrame.mock.calls.length).toBeLessThanOrEqual(31)
    expect(onOrbitFrame.mock.calls.length).toBeGreaterThanOrEqual(24)
    // Quadros mais lentos que 33 ms não são limitados (1 pedido por quadro).
    onOrbitFrame.mockClear()
    for (let i = 0; i < 10; i += 1) time.frame(50)
    expect(onOrbitFrame).toHaveBeenCalledTimes(10)
  })

  it('o ângulo é função do tempo, não do número de quadros', () => {
    const slow = orbiting()
    const fast = orbiting()
    const phaseAt = (env: ReturnType<typeof orbiting>, until: number) => {
      while (env.time.now() < until) env.time.frame(env === slow ? 100 : 8)
      env.time.set(until)
      env.motion.beginFrame()
      return [env.motion.orbitPhase(0), env.motion.orbitPhase(1)]
    }
    const target = 8000
    expect(phaseAt(slow, target)).toEqual(phaseAt(fast, target))
  })

  it('pausa com a aba oculta (sem quadros) e retoma de onde parou', () => {
    const visibility = tab()
    const { motion, time, onOrbitFrame, onActiveChange } = orbiting(
      visibility.source,
    )
    const phase = () => {
      motion.beginFrame()
      return motion.orbitPhase(0)
    }
    time.set(10_000)
    const before = phase()
    visibility.set(true)
    expect(time.pending()).toBe(0)
    expect(motion.isRunning).toBe(false)
    expect(onActiveChange).toHaveBeenLastCalledWith(false)
    // Ocultas por 60 s: nada de quadros e a fase não anda.
    onOrbitFrame.mockClear()
    time.set(70_000)
    expect(onOrbitFrame).not.toHaveBeenCalled()
    expect(phase()).toBeCloseTo(before, 6)
    visibility.set(false)
    expect(motion.isRunning).toBe(true)
    expect(time.pending()).toBe(1)
    expect(phase()).toBeCloseTo(before, 6)
    // Depois de visível, volta a girar normalmente.
    time.set(72_000)
    expect(phase()).toBeGreaterThan(before)
    expect(phase() - before).toBeLessThan(Math.PI / 4)
  })

  it('desligar o movimento de fundo congela os anéis (estáticos) e para o laço', () => {
    const { motion, time, onOrbitFrame } = orbiting()
    time.set(15_000)
    motion.beginFrame()
    expect(motion.orbitPhase(0)).toBeGreaterThan(0.1)
    onOrbitFrame.mockClear()
    motion.setOrbit(false)
    // Um quadro para refletir a fase estática; os anéis continuam desenhados.
    expect(onOrbitFrame).toHaveBeenCalledTimes(1)
    expect(motion.ringId()).toBe('alert:1')
    expect(motion.ringAmount()).toBe(1)
    expect(motion.orbitPhase(0)).toBe(
      staticMotion(null, 'alert:1').orbitPhase(0),
    )
    time.runUntilIdle()
    expect(time.pending()).toBe(0)
    expect(motion.isRunning).toBe(false)
    expect(onOrbitFrame).toHaveBeenCalledTimes(1)
    time.set(60_000)
    motion.beginFrame()
    expect(motion.orbitPhase(0)).toBe(
      staticMotion(null, 'alert:1').orbitPhase(0),
    )
    // Religar retoma a rotação sem salto (parte da fase inicial).
    motion.setOrbit(true)
    motion.beginFrame()
    expect(motion.orbitPhase(0)).toBeCloseTo(0, 6)
    expect(motion.isRunning).toBe(true)
    time.set(62_000)
    motion.beginFrame()
    expect(motion.orbitPhase(0)).toBeGreaterThan(0)
  })

  it('dispose cancela o aviso de visibilidade', () => {
    const visibility = tab()
    const { motion } = controller(true, visibility.source)
    expect(visibility.listeners()).toBe(1)
    motion.dispose()
    expect(visibility.listeners()).toBe(0)
  })
})

describe('canvas-motion · entrada de nós que ficam visíveis depois', () => {
  const MORE = {
    ...GRAPH,
    nodeIds: [...GRAPH.nodeIds, 'ip:new', 'event:new'],
    links: GRAPH.links,
  }

  function revealed() {
    const env = controller()
    env.motion.startReveal()
    env.time.runUntilIdle()
    env.time.set(3000)
    return env
  }

  it('nós inéditos entram com fade em cerca de 250 a 320 ms; os demais não animam', () => {
    expect(MOTION.enterMs).toBeGreaterThanOrEqual(250)
    expect(MOTION.enterMs).toBeLessThanOrEqual(320)
    const { motion, time } = revealed()
    motion.setGraph(MORE)
    const at = (ms: number, id: string) => {
      time.set(3000 + ms)
      motion.beginFrame()
      return motion.reveal(id)
    }
    expect(at(0, 'ip:new')).toBe(0)
    const mid = at(MOTION.enterMs / 2, 'ip:new')
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1)
    expect(at(MOTION.enterMs, 'ip:new')).toBe(1)
    expect(at(MOTION.enterMs, 'event:new')).toBe(1)
    // Quem já estava visível não pisca nem reanima.
    for (const ms of [0, 50, 140, 280])
      for (const id of GRAPH.nodeIds) expect(at(ms, id)).toBe(1)
    // A aresta aparece junto com o último extremo.
    expect(motion.edgeReveal('ip:new', 'alert:1')).toBe(1)
    time.set(3000)
    motion.beginFrame()
    expect(motion.edgeReveal('ip:new', 'alert:1')).toBe(0)
  })

  it('liga o laço só enquanto entram e usa a curva do DS', () => {
    const { motion, time, onActiveChange } = revealed()
    onActiveChange.mockClear()
    motion.setGraph(MORE)
    expect(onActiveChange).toHaveBeenLastCalledWith(true)
    time.set(3000 + MOTION.enterMs / 4)
    motion.beginFrame()
    expect(motion.reveal('ip:new')).toBeCloseTo(easeStandard(0.25), 5)
    time.runUntilIdle()
    expect(onActiveChange).toHaveBeenLastCalledWith(false)
    expect(time.pending()).toBe(0)
  })

  it('ocultar e mostrar de novo faz a entrada de novo; repetir os mesmos dados, não', () => {
    const { motion, time } = revealed()
    motion.setGraph(MORE)
    time.runUntilIdle()
    time.set(5000)
    motion.setGraph(MORE)
    motion.beginFrame()
    expect(motion.reveal('ip:new')).toBe(1)
    motion.setGraph(GRAPH)
    time.set(6000)
    motion.setGraph(MORE)
    motion.beginFrame()
    expect(motion.reveal('ip:new')).toBe(0)
    expect(motion.reveal('alert:1')).toBe(1)
  })

  it('antes da revelação inicial não há entrada própria (a revelação cobre todos)', () => {
    const { motion, time } = controller()
    motion.setGraph(MORE)
    expect(time.requested()).toBe(0)
    motion.startReveal()
    time.set(0)
    motion.beginFrame()
    expect(motion.reveal('ip:new')).toBe(0)
    time.runUntilIdle()
    motion.beginFrame()
    expect(motion.reveal('ip:new')).toBe(1)
  })

  it('com movimento reduzido entram de uma vez, sem quadros', () => {
    const { motion, time, onActiveChange } = controller(false)
    motion.startReveal()
    motion.setGraph(MORE)
    motion.beginFrame()
    expect(motion.reveal('ip:new')).toBe(1)
    expect(time.requested()).toBe(0)
    expect(onActiveChange).not.toHaveBeenCalled()
  })
})

describe('canvas-motion · movimento reduzido (animate = false)', () => {
  it('nunca agenda quadros e vai direto aos valores finais', () => {
    const { motion, time, onActiveChange, onInstantChange } = controller(false)
    expect(motion.animated).toBe(false)
    motion.startReveal()
    motion.beginFrame()
    expect(motion.reveal('ip:far')).toBe(1)
    motion.setSelection('alert:1', HIGHLIGHT)
    motion.beginFrame()
    expect(motion.dim('ip:far')).toBe(1)
    expect(motion.dim('event:a')).toBe(0)
    expect(motion.edgeLit('l3')).toBe(1)
    expect(motion.focus()).toBe(1)
    expect(motion.ringAmount()).toBe(1)
    motion.setHover('event:a')
    motion.beginFrame()
    expect(motion.hover('event:a')).toBe(1)
    expect(onInstantChange).toHaveBeenCalledTimes(1)
    motion.setSelection(null, null)
    motion.beginFrame()
    expect(motion.dim('ip:far')).toBe(0)
    expect(motion.edgeLit('l1')).toBe(0)
    expect(motion.ringAmount()).toBe(0)
    expect(time.requested()).toBe(0)
    expect(onActiveChange).not.toHaveBeenCalled()
  })

  it('anéis estáticos: a fase não muda com o tempo', () => {
    const { motion, time } = controller(false)
    motion.setSelection('alert:1', HIGHLIGHT)
    time.set(0)
    motion.beginFrame()
    const first = [motion.orbitPhase(0), motion.orbitPhase(1)]
    time.set(30_000)
    motion.beginFrame()
    expect([motion.orbitPhase(0), motion.orbitPhase(1)]).toEqual(first)
  })
})

describe('canvas-motion · ciclo de vida', () => {
  it('dispose cancela o quadro pendente e avisa que parou', () => {
    const { motion, time, onActiveChange } = controller()
    motion.startReveal()
    expect(time.pending()).toBe(1)
    motion.dispose()
    expect(time.pending()).toBe(0)
    expect(motion.isRunning).toBe(false)
    expect(onActiveChange).toHaveBeenLastCalledWith(false)
  })
})
