import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { CalendarClock, ClipboardCheck, Plus, Scissors } from 'lucide-react'
import { DashboardPanel } from '@/components/dashboard/dashboard-panel'
import { QuickActions } from '@/components/dashboard/quick-actions'
import { StatCards } from '@/components/dashboard/stat-cards'
import { SurgeryPipeline } from '@/components/dashboard/surgery-pipeline'
import { PageHeader } from '@/components/layout/page-header'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { api } from '@/lib/api'

export function VisaoGeralPage() {
  const cirurgias = useQuery({ queryKey: ['cirurgias'], queryFn: () => api.cirurgias.list() })
  const autorizacoes = useQuery({ queryKey: ['autorizacoes'], queryFn: () => api.autorizacoes.list() })
  const agenda = useQuery({ queryKey: ['agenda'], queryFn: () => api.agenda.list() })

  const proximas = (cirurgias.data ?? [])
    .filter((c) => c.status === 'ativa' && c.dataPrevista)
    .sort((a, b) => +new Date(a.dataPrevista as string) - +new Date(b.dataPrevista as string))
    .slice(0, 5)
    .map((c) => ({
      id: c.id,
      primary: c.procedimento,
      secondary: `${c.dataPrevista ? new Date(c.dataPrevista).toLocaleDateString('pt-BR') : 'Sem data'} · ${c.hospital ?? 'Hospital a definir'}`,
    }))

  const pendentes = (autorizacoes.data ?? [])
    .filter((a) => a.status === 'pendente')
    .slice(0, 5)
    .map((a) => ({ id: a.id, primary: `${a.convenio} · guia ${a.guia ?? '—'}` }))

  const today = new Date().toISOString().slice(0, 10)
  const hoje = (agenda.data ?? [])
    .filter((a) => a.status === 'agendado' && a.data.slice(0, 10) === today)
    .slice(0, 5)
    .map((a) => ({
      id: a.id,
      primary: new Date(a.data).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      secondary: a.sala ? `Sala ${a.sala}` : undefined,
    }))

  return (
    <>
      <PageHeader
        title="Visão Geral"
        description="Acompanhe os principais indicadores do secretariado médico."
        actions={
          <Link to="/cirurgias" className={cn(buttonVariants(), 'h-9 px-4')}>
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
              isLoading={cirurgias.isLoading}
              items={proximas}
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
            isLoading={autorizacoes.isLoading}
            items={pendentes}
          />
          <DashboardPanel
            title="Agenda de hoje"
            description="Consultas e compromissos do dia."
            href="/agenda"
            emptyIcon={CalendarClock}
            emptyTitle="Agenda vazia"
            emptyDescription="Os compromissos do dia serão exibidos aqui."
            isLoading={agenda.isLoading}
            items={hoje}
          />
        </div>
      </div>
    </>
  )
}
