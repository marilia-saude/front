import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, EmptyState, PageHeader } from '@/components/ui'

export function Autorizacoes() {
  const { data, isLoading } = useQuery({ queryKey: ['autorizacoes'], queryFn: () => api.autorizacoes.list() })
  return (
    <div className="space-y-4">
      <PageHeader title="Autorizações" description="tb_autorizacoes — guias e convênios" />
      <Card className="p-4">
        {isLoading ? (
          <p className="text-sm text-ink-500">Carregando…</p>
        ) : !data?.length ? (
          <EmptyState title="Nenhuma autorização" description="Cadastre via POST /autorizacoes." />
        ) : (
          <ul className="divide-y">
            {data.map((a) => (
              <li key={a.id} className="py-2 text-sm">
                {a.convenio} · guia {a.guia ?? '—'} · <strong>{a.status}</strong>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
