import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { Card, PageHeader } from '@/components/ui'

export function Relatorios() {
  const pipeline = useQuery({ queryKey: ['cirurgias', 'pipeline'], queryFn: () => api.cirurgias.pipeline() })
  const resumo = useQuery({ queryKey: ['financeiro', 'resumo'], queryFn: () => api.financeiroMM.resumo() })
  return (
    <div className="space-y-4">
      <PageHeader title="Relatórios" description="Agregações da API Mongoose (pipeline + resumo)" />
      <Card className="p-4 text-sm">
        <pre className="overflow-auto text-xs">{JSON.stringify({ pipeline: pipeline.data, resumo: resumo.data }, null, 2)}</pre>
      </Card>
    </div>
  )
}
