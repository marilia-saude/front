import { useQuery } from '@tanstack/react-query'
import { ClipboardCheck, Package, Scissors, Stethoscope, type LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { api } from '@/lib/api'

type Stat = {
  label: string
  icon: LucideIcon
  hint: string
  value: (data: {
    cirurgias30d: number
    autorizacoesPendentes: number
    opmeAbertos: number
    medicosAtivos: number
  }) => string
}

const stats: Stat[] = [
  { label: 'Cirurgias agendadas', icon: Scissors, hint: 'Próximos 30 dias', value: (d) => String(d.cirurgias30d) },
  { label: 'Autorizações pendentes', icon: ClipboardCheck, hint: 'Aguardando convênio', value: (d) => String(d.autorizacoesPendentes) },
  { label: 'OPME em cotação', icon: Package, hint: 'Materiais especiais', value: (d) => String(d.opmeAbertos) },
  { label: 'Médicos ativos', icon: Stethoscope, hint: 'Corpo clínico atendido', value: (d) => String(d.medicosAtivos) },
]

function useStats() {
  const cirurgias = useQuery({ queryKey: ['cirurgias'], queryFn: () => api.cirurgias.list() })
  const autorizacoes = useQuery({ queryKey: ['autorizacoes'], queryFn: () => api.autorizacoes.list() })
  const opme = useQuery({ queryKey: ['opme'], queryFn: () => api.opme.list() })
  const medicos = useQuery({ queryKey: ['medicos'], queryFn: () => api.medicos.list() })

  const now = new Date()
  const in30d = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
  const cirurgias30d = (cirurgias.data ?? []).filter((c) => {
    if (!c.dataPrevista || c.status !== 'ativa') return false
    const date = new Date(c.dataPrevista)
    return date >= now && date <= in30d
  }).length

  return {
    isLoading: cirurgias.isLoading || autorizacoes.isLoading || opme.isLoading || medicos.isLoading,
    data: {
      cirurgias30d,
      autorizacoesPendentes: (autorizacoes.data ?? []).filter((a) => a.status === 'pendente').length,
      opmeAbertos: (opme.data ?? []).filter((o) => o.status === 'solicitado').length,
      medicosAtivos: (medicos.data ?? []).filter((m) => m.ativo).length,
    },
  }
}

export function StatCards() {
  const { isLoading, data } = useStats()

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, icon: Icon, hint, value }) => (
        <Card key={label} className="gap-0 py-0">
          <CardContent className="flex items-start justify-between p-5">
            <div>
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-2 font-heading text-3xl font-semibold text-primary" aria-label={isLoading ? 'Carregando' : label}>
                {isLoading ? '—' : value(data)}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-lg bg-secondary text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
