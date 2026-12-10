import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

const stages = [
  'Solicitação',
  'Autorização',
  'OPME',
  'Agendada',
  'Realizada',
  'Faturamento',
]

export function SurgeryPipeline() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-primary">Fluxo das cirurgias</CardTitle>
        <CardDescription>
          Etapas de acompanhamento de cada procedimento cirúrgico.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {stages.map((stage, index) => (
            <li
              key={stage}
              className="relative rounded-lg border bg-background p-4"
            >
              <div className="flex items-center gap-2">
                <span className="flex size-6 items-center justify-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <span className="text-sm font-medium">{stage}</span>
              </div>
              <p className="mt-3 font-heading text-2xl font-semibold text-primary" aria-label="Sem dados">
                —
              </p>
              <div className="mt-3 h-1 rounded-full bg-muted">
                <div className="h-1 w-0 rounded-full bg-success" />
              </div>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  )
}
