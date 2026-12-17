import type {
  MotionClock,
  FrameScheduler,
} from '@/features/observatory/canvas-motion'

/** Contexto 2D falso: registra chamadas e valores atribuídos, o bastante para checar o desenho. */
export function fakeContext(options: { transform?: DOMMatrix | null } = {}) {
  const calls: { name: string; args: unknown[] }[] = []
  const state: Record<string, unknown> = {}
  /** Todo valor atribuído a `fillStyle`/`strokeStyle`, em ordem. */
  const colors: unknown[] = []
  const gradient = () => ({ addColorStop: () => undefined })
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop in target) return target[prop]
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient')
        return (...args: unknown[]) => {
          calls.push({ name: prop, args })
          return gradient()
        }
      if (prop === 'getTransform')
        return options.transform === undefined
          ? undefined
          : () => options.transform
      return (...args: unknown[]) => {
        calls.push({ name: prop, args })
      }
    },
    set(target, prop: string, value) {
      if (prop === 'fillStyle' || prop === 'strokeStyle') colors.push(value)
      target[prop] = value
      return true
    },
  }) as unknown as CanvasRenderingContext2D
  const count = (name: string) => calls.filter((c) => c.name === name).length
  return { ctx, calls, state, colors, count }
}

/** Relógio e agenda manuais: o teste avança o tempo e dispara os quadros. */
export function manualTime() {
  let time = 0
  let nextId = 1
  const pending = new Map<number, () => void>()
  let requested = 0
  const clock: MotionClock = { now: () => time }
  const scheduler: FrameScheduler = {
    request: (callback) => {
      requested += 1
      const id = nextId
      nextId += 1
      pending.set(id, callback)
      return id
    },
    cancel: (id) => {
      pending.delete(id)
    },
  }
  return {
    clock,
    scheduler,
    set: (value: number) => {
      time = value
    },
    now: () => time,
    pending: () => pending.size,
    requested: () => requested,
    /** Avança `ms` e dispara um quadro (se houver). */
    frame(ms = 16) {
      time += ms
      const entries = [...pending.entries()]
      pending.clear()
      for (const [, callback] of entries) callback()
    },
    /** Quadros de 16 ms até a agenda esvaziar; devolve quantos rodaram. */
    runUntilIdle(limit = 2000) {
      let frames = 0
      while (pending.size > 0 && frames < limit) {
        this.frame(16)
        frames += 1
      }
      return frames
    },
  }
}
