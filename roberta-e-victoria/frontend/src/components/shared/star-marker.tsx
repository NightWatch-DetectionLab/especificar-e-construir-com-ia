import starUrl from '@/assets/illustrations/estrela-destaque.svg'
import { cn } from '@/lib/utils'

/*
  Estrela oficial (estrela-destaque.svg) como máscara pintada com currentColor,
  para herdar a cor do marcador sem recriar o desenho. Sempre decorativa: o
  estado "ativo" é comunicado por aria-current no item.
*/
export function StarMarker({ className }: { className?: string }) {
  const mask = `url("${starUrl}")`
  return (
    <span
      data-slot="star-marker"
      aria-hidden="true"
      className={cn('inline-block size-2.5 shrink-0 bg-current', className)}
      style={{
        maskImage: mask,
        WebkitMaskImage: mask,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
      }}
    />
  )
}
