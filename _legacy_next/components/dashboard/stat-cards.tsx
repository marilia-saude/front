import { ClipboardCheck, Package, Scissors, Stethoscope, type LucideIcon } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

type Stat = {
  label: string
  icon: LucideIcon
  hint: string
}

const stats: Stat[] = [
  { label: 'Cirurgias agendadas', icon: Scissors, hint: 'Próximos 30 dias' },
  { label: 'Autorizações pendentes', icon: ClipboardCheck, hint: 'Aguardando convênio' },
  { label: 'OPME em cotação', icon: Package, hint: 'Materiais especiais' },
  { label: 'Médicos ativos', icon: Stethoscope, hint: 'Corpo clínico atendido' },
]

export function StatCards() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map(({ label, icon: Icon, hint }) => (
        <Card key={label} className="gap-0 py-0">
          <CardContent className="flex items-start justify-between p-5">
            <div>
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-2 font-heading text-3xl font-semibold text-primary" aria-label="Sem dados">
                —
              </p>
              <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-lg bg-secondary text-primary">
              <Icon className="size-5" aria-hidden="true" />
            </span>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
