import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, EmptyState, PageHeader } from '@/components/ui'

const ETAPAS = [
  { key: 'solicitacao', label: 'Solicitação' },
  { key: 'autorizacao', label: 'Autorização' },
  { key: 'opme', label: 'OPME' },
  { key: 'agendada', label: 'Agendada' },
  { key: 'realizada', label: 'Realizada' },
  { key: 'faturamento', label: 'Faturamento' },
] as const

export function VisaoGeral() {
  const pipeline = useQuery({ queryKey: ['cirurgias', 'pipeline'], queryFn: () => api.cirurgias.pipeline() })
  const resumo = useQuery({ queryKey: ['financeiro', 'resumo'], queryFn: () => api.financeiroMM.resumo() })

  return (
    <div className="space-y-6">
      <PageHeader title="Visão geral" description="Pipeline cirúrgico + resumo financeiro (Mongoose)" />

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs uppercase text-ink-500">Receitas pagas</p>
          <p className="text-2xl font-semibold tabular-nums">
            {resumo.data ? `R$ ${resumo.data.receitasPagas.toFixed(2)}` : '—'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-ink-500">Despesas pagas</p>
          <p className="text-2xl font-semibold tabular-nums">
            {resumo.data ? `R$ ${resumo.data.despesasPagas.toFixed(2)}` : '—'}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase text-ink-500">Saldo</p>
          <p className="text-2xl font-semibold tabular-nums">
            {resumo.data ? `R$ ${resumo.data.saldo.toFixed(2)}` : '—'}
          </p>
        </Card>
      </div>

      <Card className="p-4">
        <h2 className="font-display text-lg">Pipeline cirúrgico</h2>
        {!pipeline.data ? (
          <EmptyState title="Carregando pipeline…" description="Buscando /cirurgias/pipeline na API Mongoose." />
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-6">
            {ETAPAS.map((e) => (
              <div key={e.key} className="rounded-xl border p-3 text-center">
                <p className="text-xs text-ink-500">{e.label}</p>
                <p className="text-2xl font-bold tabular-nums">{pipeline.data.totais[e.key] ?? 0}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
