import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, EmptyState, PageHeader } from '@/components/ui'

export function Opme() {
  const { data, isLoading } = useQuery({ queryKey: ['opme'], queryFn: () => api.opme.list() })
  return (
    <div className="space-y-4">
      <PageHeader title="OPME" description="tb_opme — materiais e fornecedores" />
      <Card className="p-4">
        {isLoading ? (
          <p className="text-sm text-ink-500">Carregando…</p>
        ) : !data?.length ? (
          <EmptyState title="Nenhum item OPME" description="Cadastre via POST /opme." />
        ) : (
          <ul className="divide-y">
            {data.map((o) => (
              <li key={o.id} className="py-2 text-sm">
                <strong>{o.item}</strong> ×{o.quantidade} · {o.status}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
