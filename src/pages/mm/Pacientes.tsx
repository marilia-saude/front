import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, EmptyState, PageHeader } from '@/components/ui'

export function Pacientes() {
  const { data, isLoading } = useQuery({ queryKey: ['pacientes'], queryFn: () => api.pacientes.list() })
  return (
    <div className="space-y-4">
      <PageHeader title="Pacientes" description="tb_pacientes / Mongoose" />
      <Card className="p-4">
        {isLoading ? (
          <p className="text-sm text-ink-500">Carregando…</p>
        ) : !data?.length ? (
          <EmptyState title="Nenhum paciente" description="Cadastre via POST /pacientes." />
        ) : (
          <ul className="divide-y">
            {data.map((p) => (
              <li key={p.id} className="py-2 text-sm">
                <strong>{p.nome}</strong> {p.convenio ? `· ${p.convenio}` : ''}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
