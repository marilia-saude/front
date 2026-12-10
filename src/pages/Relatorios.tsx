import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import * as XLSX from 'xlsx'
import { Download } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { api } from '@/lib/api'

function toSheet(rows: Record<string, unknown>[]): XLSX.WorkSheet {
  return XLSX.utils.json_to_sheet(rows)
}

export function RelatoriosPage() {
  const [exporting, setExporting] = useState(false)
  const resumo = useQuery({ queryKey: ['financeiro', 'resumo'], queryFn: () => api.financeiro.resumo() })
  const pipeline = useQuery({ queryKey: ['cirurgias', 'pipeline'], queryFn: () => api.cirurgias.pipeline() })

  async function exportar() {
    setExporting(true)
    try {
      const [cirurgias, financeiro, autorizacoes] = await Promise.all([
        api.cirurgias.list(),
        api.financeiro.list(),
        api.autorizacoes.list(),
      ])
      const workbook = XLSX.utils.book_new()
      XLSX.utils.book_append_sheet(workbook, toSheet(cirurgias as unknown as Record<string, unknown>[]), 'Cirurgias')
      XLSX.utils.book_append_sheet(workbook, toSheet(financeiro as unknown as Record<string, unknown>[]), 'Financeiro')
      XLSX.utils.book_append_sheet(workbook, toSheet(autorizacoes as unknown as Record<string, unknown>[]), 'Autorizacoes')
      XLSX.writeFile(workbook, `mm-relatorio-${new Date().toISOString().slice(0, 10)}.xlsx`)
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Relatórios"
        description="Indicadores e relatórios gerenciais do secretariado."
        actions={
          <Button className="h-9 px-4" disabled={exporting} onClick={() => void exportar()}>
            <Download aria-hidden="true" />
            {exporting ? 'Gerando…' : 'Gerar relatório'}
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-primary">Resumo financeiro</CardTitle>
            <CardDescription>Honorários e repasses (dados da API).</CardDescription>
          </CardHeader>
          <CardContent>
            {resumo.isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Receitas pagas</dt>
                  <dd className="font-heading text-xl font-semibold text-primary">
                    {(resumo.data?.receitasPagas ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Despesas pagas</dt>
                  <dd className="font-heading text-xl font-semibold text-primary">
                    {(resumo.data?.despesasPagas ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Saldo</dt>
                  <dd className="font-heading text-xl font-semibold text-primary">
                    {(resumo.data?.saldo ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Pendente</dt>
                  <dd className="font-heading text-xl font-semibold text-primary">
                    {(resumo.data?.pendente ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                  </dd>
                </div>
              </dl>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-primary">Fluxo cirúrgico</CardTitle>
            <CardDescription>Totais por etapa (dados da API).</CardDescription>
          </CardHeader>
          <CardContent>
            {pipeline.isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando…</p>
            ) : (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                {(pipeline.data?.etapas ?? []).map((etapa) => (
                  <div key={etapa}>
                    <dt className="text-muted-foreground">{etapa}</dt>
                    <dd className="font-heading text-xl font-semibold text-primary">
                      {pipeline.data?.totais[etapa] ?? 0}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}
