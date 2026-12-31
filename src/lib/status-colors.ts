import type { SolicitacaoStatus } from '@/lib/types'

/**
 * Paleta única de status das solicitações (extraída dos cards da cliente).
 * Cada status tem cor de fundo, texto com contraste ≥ 4.5:1 e borda lateral.
 */
export type StatusColor = {
  /** Cor da faixa/borda lateral dos cards e colunas do kanban. */
  side: string
  /** Fundo do selo/badge. */
  bg: string
  /** Texto do selo/badge (contraste legível). */
  text: string
  /** Borda sutil do selo. */
  border: string
}

export const STATUS_COLORS: Record<SolicitacaoStatus, StatusColor> = {
  pendente: { side: '#E3A93D', bg: '#E3A93D', text: '#2B2100', border: '#C98F22' },
  em_analise: { side: '#A2CDF8', bg: '#A2CDF8', text: '#0B2A4A', border: '#7FB3E6' },
  aguard_doc: { side: '#A660D4', bg: '#A660D4', text: '#16061F', border: '#8A47B8' },
  autorizada: { side: '#1FAD7D', bg: '#1FAD7D', text: '#04241A', border: '#168A63' },
  docs_enviados: { side: '#6663D8', bg: '#6663D8', text: '#FFFFFF', border: '#514EC0' },
  docs_recebidos: { side: '#34B2A4', bg: '#34B2A4', text: '#04231F', border: '#269083' },
  realizada: { side: '#8ED8E5', bg: '#8ED8E5', text: '#0A2A30', border: '#69BCCB' },
  faturada: { side: '#D87D2C', bg: '#D87D2C', text: '#2B1500', border: '#B8641D' },
  negada: { side: '#D43E3F', bg: '#D43E3F', text: '#FFFFFF', border: '#AE2C2D' },
  cancelada: { side: '#E8E9ED', bg: '#E8E9ED', text: '#334155', border: '#C9CBD2' },
}

export function statusBadgeStyle(status: SolicitacaoStatus): {
  backgroundColor: string
  color: string
  borderColor: string
} {
  const c = STATUS_COLORS[status] ?? STATUS_COLORS.pendente
  return { backgroundColor: c.bg, color: c.text, borderColor: c.border }
}

export function statusSideStyle(status: SolicitacaoStatus): { borderLeftColor: string } {
  const c = STATUS_COLORS[status] ?? STATUS_COLORS.pendente
  return { borderLeftColor: c.side }
}
