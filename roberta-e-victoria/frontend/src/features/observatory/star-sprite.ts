import starUrl from '@/assets/illustrations/estrela-destaque.svg'

const SPRITE_SIZE = 64

/**
 * Estrela oficial (estrela-destaque.svg) tingida com a cor do marcador, para o
 * canvas. O SVG usa `currentColor`, que numa imagem seria preto; por isso a cor
 * é aplicada em um canvas auxiliar (source-in). Resolve `null` se a imagem ou o
 * contexto 2D não estiverem disponíveis: o chamador usa o desenho de reserva.
 */
export function loadStarSprite(
  color: string,
): Promise<CanvasImageSource | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null)
      return
    }
    const image = new Image()
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = SPRITE_SIZE
        canvas.height = SPRITE_SIZE
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.drawImage(image, 0, 0, SPRITE_SIZE, SPRITE_SIZE)
        ctx.globalCompositeOperation = 'source-in'
        ctx.fillStyle = color
        ctx.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE)
        resolve(canvas)
      } catch {
        resolve(null)
      }
    }
    image.onerror = () => resolve(null)
    image.src = starUrl
  })
}
