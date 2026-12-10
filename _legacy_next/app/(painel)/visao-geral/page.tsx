import type { Metadata } from 'next'
import Link from 'next/link'
import { CalendarClock, ClipboardCheck, Plus, Scissors } from 'lucide-react'
import { DashboardPanel } from '@/components/dashboard/dashboard-panel'
import { QuickActions } from '@/components/dashboard/quick-actions'
import { StatCards } from '@/components/dashboard/stat-cards'
import { SurgeryPipeline } from '@/components/dashboard/surgery-pipeline'
import { PageHeader } from '@/components/layout/page-header'
import { buttonVariants } from '@/components/ui/button'

export const metadata: Metadata = {
  title: 'Visão Geral',
}

export default function VisaoGeralPage() {
  return (
    <>
      <PageHeader
        title="Visão Geral"
        description="Acompanhe os principais indicadores do secretariado médico."
        actions={
          <Link href="/cirurgias" className={buttonVariants({ className: 'h-9 px-4' })}>
            <Plus aria-hidden="true" />
            Nova cirurgia
          </Link>
        }
      />

      <div className="flex flex-col gap-6">
        <StatCards />
        <SurgeryPipeline />

        <div className="grid gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <DashboardPanel
              title="Próximas cirurgias"
              description="Procedimentos agendados para os próximos dias."
              href="/cirurgias"
              emptyIcon={Scissors}
              emptyTitle="Nenhuma cirurgia cadastrada"
              emptyDescription="As cirurgias aparecerão aqui assim que forem registradas no sistema."
            />
          </div>
          <QuickActions />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <DashboardPanel
            title="Autorizações pendentes"
            description="Solicitações aguardando retorno dos convênios."
            href="/autorizacoes"
            emptyIcon={ClipboardCheck}
            emptyTitle="Nenhuma autorização pendente"
            emptyDescription="As solicitações enviadas aos convênios serão listadas aqui."
          />
          <DashboardPanel
            title="Agenda de hoje"
            description="Consultas e compromissos do dia."
            href="/agenda"
            emptyIcon={CalendarClock}
            emptyTitle="Agenda vazia"
            emptyDescription="Os compromissos do dia serão exibidos aqui."
          />
        </div>
      </div>
    </>
  )
}
