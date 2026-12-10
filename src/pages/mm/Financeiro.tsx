import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, EmptyState, PageHeader } from '@/components/ui'

export function Financeiro() {
  const { data, isLoading } = useQuery({ queryKey: ['financeiroMM'], queryFn: () => api.financeiroMM.list() })
  return (
    <div className="space-y-4">
      <PageHeader title="Financeiro" description="tb_lancamentos — honorários e repasses" />
      <Card className="p-4">
        {isLoading ? (
          <p className="text-sm text-ink-500">Carregando…</p>
        ) : !data?.length ? (
          <EmptyState title="Nenhum lançamento" description="Cadastre via POST /financeiro." />
        ) : (
          <ul className="divide-y">
            {data.map((l) => (
              <li key={l.id} className="py-2 text-sm tabular-nums">
                <strong>{l.tipo}</strong> R$ {l.valor.toFixed(2)} — {l.descricao} · {l.status}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
