import compactDark from '@/assets/brand/nightwatch-horizontal-compacta-escuro.svg'
import principalDark from '@/assets/brand/nightwatch-horizontal-principal-escuro.svg'
import symbolDark from '@/assets/brand/nightwatch-simbolo-essencial-escuro.svg'
import { cn } from '@/lib/utils'

export interface BrandMarkProps {
  className?: string
}

/*
  Identificação única do App Shell. Usa só os SVG oficiais do manual v1.0, na
  variante `-escuro` (o cabeçalho global é orbital nos dois temas), sem
  recriar a logo nem digitar o lettering.

  A escolha da variante é só CSS (container query do cabeçalho, em
  styles/index.css), com limiares em rem que escalam com a ampliação de texto:
    >= 22,5 rem  principal, desenho de 34 px (exceção ao mínimo de 48 px do manual)
    20 a 22,5    principal, desenho de 28 px
    18,5 a 20    compacta, desenho de 26 px
    < 18,5       símbolo essencial, 24 px
  As variantes não ativas ficam com display:none, que também as retira das
  tecnologias assistivas. O nome acessível "NightWatch" vem do contêiner
  (role="img"); as imagens são decorativas (alt vazio), então o nome aparece
  uma única vez, seja qual for a variante visível. Dimensões em tokens
  (styles/tokens.css) e contas em DS Essencial v0.2, seção 9.
*/
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <span
      role="img"
      aria-label="NightWatch"
      data-slot="brand-mark"
      className={cn('block shrink-0 select-none', className)}
    >
      <img
        data-variant="principal"
        src={principalDark}
        alt=""
        width={180.69}
        height={45.33}
        draggable={false}
      />
      <img
        data-variant="principal-sm"
        src={principalDark}
        alt=""
        width={148.81}
        height={37.33}
        draggable={false}
      />
      <img
        data-variant="compact"
        src={compactDark}
        alt=""
        width={138.18}
        height={34.67}
        draggable={false}
      />
      <img
        data-variant="symbol"
        src={symbolDark}
        alt=""
        width={24}
        height={24}
        draggable={false}
      />
    </span>
  )
}
