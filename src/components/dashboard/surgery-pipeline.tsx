import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api'

const stages = [
  { key: 'solicitacao', label: 'Solicitação' },
  { key: 'autorizacao', label: 'Autorização' },
  { key: 'opme', label: 'OPME' },
  { key: 'agendada', label: 'Agendada' },
  { key: 'realizada', label: 'Realizada' },
  { key: 'faturamento', label: 'Faturamento' },
] as const

export function SurgeryPipeline() {
  const { data, isLoading } = useQuery({
    queryKey: ['cirurgias', 'pipeline'],
    queryFn: () => api.cirurgias.pipeline(),
  })

  const totals = data?.totais ?? {}
  const max = Math.max(1, ...stages.map((s) => totals[s.key] ?? 0))

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-primary">Fluxo das cirurgias</CardTitle>
        <CardDescription>
          Etapas de acompanhamento de cada procedimento cirúrgico.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {stages.map((stage, index) => {
            const total = totals[stage.key] ?? 0
            return (
              <li
                key={stage.key}
                className="relative rounded-lg border bg-background p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                    {index + 1}
                  </span>
                  <span className="text-sm font-medium">{stage.label}</span>
                </div>
                <p className="mt-3 font-heading text-2xl font-semibold text-primary">
                  {isLoading ? '—' : total}
                </p>
                <div className="mt-3 h-1 rounded-full bg-muted">
                  <div
                    className="h-1 rounded-full bg-success transition-all"
                    style={{ width: `${Math.round((total / max) * 100)}%` }}
                  />
                </div>
              </li>
            )
          })}
        </ol>
      </CardContent>
    </Card>
  )
}
