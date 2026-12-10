import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, EmptyState, PageHeader } from '@/components/ui'

export function Medicos() {
  const { data, isLoading } = useQuery({ queryKey: ['medicos'], queryFn: () => api.medicos.list() })
  return (
    <div className="space-y-4">
      <PageHeader title="Médicos" description="Corpo clínico (tb_medicos / Mongoose)" />
      <Card className="p-4">
        {isLoading ? (
          <p className="text-sm text-ink-500">Carregando…</p>
        ) : !data?.length ? (
          <EmptyState title="Nenhum médico" description="Cadastre via POST /medicos (nome, crm, uf, especialidade)." />
        ) : (
          <ul className="divide-y">
            {data.map((m) => (
              <li key={m.id} className="py-2 text-sm">
                <strong>{m.nome}</strong> — {m.especialidade} · CRM {m.crm}/{m.uf}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
