import horizontalDark from '@/assets/brand/nightwatch-horizontal-compacta-escuro.svg'
import symbolDark from '@/assets/brand/nightwatch-simbolo-essencial-escuro.svg'
import { cn } from '@/lib/utils'

export interface BrandMarkProps {
  /** `horizontal`: assinatura compacta (34,7 px). `symbol`: símbolo essencial (24 px). */
  variant?: 'horizontal' | 'symbol'
  className?: string
}

/*
  Usa só os SVG oficiais do manual v1.0, na variante `-escuro` (a sidebar é
  escura nos dois temas). Nunca recriar a logo nem digitar o lettering.
  A assinatura tem proporção 7812,4 : 1960. O desenho ocupa 1470 das 1960
  unidades de altura (o resto é margem do arquivo): 138,2 × 34,67 px dá 26 px
  de desenho, dentro da faixa da compacta (24 a 48 px), com área de proteção
  (x = 12,4 px) cabendo no cabeçalho de 56 px e a 16,8 px do botão de recolher.
  A assinatura principal (4 estrelas) é a variante prioritária quando espaço e
  legibilidade permitem (DS Essencial v0.2, seção 9, item 14); aqui a compacta
  é usada por limitação de renderização e de área de proteção. O símbolo é
  quadrado.
*/
export function BrandMark({
  variant = 'horizontal',
  className,
}: BrandMarkProps) {
  const symbol = variant === 'symbol'
  return (
    <img
      data-slot="brand-mark"
      src={symbol ? symbolDark : horizontalDark}
      alt="NightWatch"
      width={symbol ? 24 : 138.2}
      height={symbol ? 24 : 34.67}
      className={cn('block shrink-0 select-none', className)}
      draggable={false}
    />
  )
}
