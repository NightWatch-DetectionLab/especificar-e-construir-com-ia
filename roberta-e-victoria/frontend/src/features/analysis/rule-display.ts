import type { RuleId } from '@/types/rules'

/*
  Apresentação das regras no Painel (nomes e cor das barras de distribuição).
  Usada pelo `RuleLabel`, um rótulo leve (ID em mono e nome em texto normal,
  sem caixa nem ponto colorido) que não substitui o `RuleBadge`, intacto nos
  demais módulos.

  Cor: as regras NÃO têm cor própria. Os tokens --cat-* são reservados às
  entidades do universo visual (usuário, IP, aplicação) e não identificam
  regras; a regra é identificada pelo ID e pelo nome, em texto. As três barras
  de "Alertas por regra" usam UMA cor de visualização comum, --d2 (lavanda da
  baseline, token dormente: entra por `(--d2)`, sem @theme). Por ser a mesma cor
  nas três, ela não distingue regras nem indica severidade; só desenha a
  proporção, e o comprimento da barra mais o texto carregam a informação.
  Contraste (WCAG 1.4.11, >= 3:1): sobre o cartão, 4,17:1 no claro (#8169DD sobre
  #FEFEFF) e 3,78:1 no escuro (#9475E5 sobre #232B5B); sobre o trilho `inset`,
  3,68:1 e 4,88:1. É um tom lavanda, distinto do azul de Sucessos (--d1) no tema
  claro (2,6:1 entre os dois); no escuro os dois se aproximam (1,2:1), mas aqui a
  barra é horizontal e fina, num cartão com título e rótulos próprios.
  Pendência de revisão: --d2 também é a série "Falhas" do gráfico ao lado. Se a
  associação incomodar, a alternativa neutra é `bg-fg-3` (--text-3: 5,74:1 e
  5,95:1 sobre o cartão), trocando só esta constante.
*/

export const RULE_BAR_CLASS = 'bg-(--d2)'

/** Mesmos nomes do `RuleBadge` (um teste confere que não divergem). */
export const RULE_NAMES: Record<RuleId, string> = {
  'AUTH-001': 'Possível força bruta',
  'AUTH-002': 'Sucesso após falhas',
  'AUTH-003': 'Login fora do horário',
}
