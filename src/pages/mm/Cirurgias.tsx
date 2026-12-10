import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, EmptyState, PageHeader } from '@/components/ui'

export function Cirurgias() {
  const { data, isLoading } = useQuery({ queryKey: ['cirurgias'], queryFn: () => api.cirurgias.list() })
  return (
    <div className="space-y-4">
      <PageHeader title="Cirurgias" description="tb_cirurgias — PATCH /cirurgias/:id/avancar move a etapa" />
      <Card className="p-4">
        {isLoading ? (
          <p className="text-sm text-ink-500">Carregando…</p>
        ) : !data?.length ? (
          <EmptyState title="Nenhuma cirurgia" description="Cadastre via POST /cirurgias (pacienteId, medicoId, procedimento)." />
        ) : (
          <ul className="divide-y">
            {data.map((c) => (
              <li key={c.id} className="py-2 text-sm">
                <strong>{c.procedimento}</strong> · etapa {c.etapa} · {c.status}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
