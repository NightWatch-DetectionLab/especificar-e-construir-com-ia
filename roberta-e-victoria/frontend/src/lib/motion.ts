/*
  Durações e curva de Motion, em segundos para a biblioteca `motion`.
  Espelham os tokens de src/styles/tokens.css; mantenha em sincronia:
  --dur-fast 120 ms · --dur-base 200 ms · --dur-view 240 ms · --ease-out-std.
  Com prefers-reduced-motion, o MotionConfig (reducedMotion="user") remove os
  deslocamentos; só a opacidade é animada.
*/
export const DURATION = { fast: 0.12, base: 0.2, view: 0.24 } as const

export const EASE_OUT_STD = [0.2, 0, 0, 1] as const
