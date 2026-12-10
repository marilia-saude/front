import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, EmptyState, PageHeader } from '@/components/ui'

export function Agenda() {
  const { data, isLoading } = useQuery({ queryKey: ['agenda'], queryFn: () => api.agenda.list() })
  return (
    <div className="space-y-4">
      <PageHeader title="Agenda" description="tb_agendamentos" />
      <Card className="p-4">
        {isLoading ? (
          <p className="text-sm text-ink-500">Carregando…</p>
        ) : !data?.length ? (
          <EmptyState title="Agenda vazia" description="Cadastre via POST /agenda." />
        ) : (
          <ul className="divide-y">
            {data.map((a) => (
              <li key={a.id} className="py-2 text-sm">
                {new Date(a.data).toLocaleString('pt-BR')} · sala {a.sala ?? '—'} · {a.status}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
