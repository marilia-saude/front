import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CalendarClock,
  CalendarDays,
  ClipboardCheck,
  FileWarning,
  Plus,
  Scale,
  Scissors,
  SplitSquareVertical,
} from 'lucide-react'
import { DashboardPanel } from '@/components/dashboard/dashboard-panel'
import { QuickActions } from '@/components/dashboard/quick-actions'
import { StatCards } from '@/components/dashboard/stat-cards'
import { SurgeryPipeline } from '@/components/dashboard/surgery-pipeline'
import { PageHeader } from '@/components/layout/page-header'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { api } from '@/lib/api'
import { useAuth } from '@/stores/auth'
import type { FiltroIndicador, SolicitacaoItem } from '@/lib/types'

function fmtDateOnly(value: string | null | undefined): string {
  if (!value) return '—'
  const raw = value.slice(0, 10)
  const [y, m, d] = raw.split('-')
  if (!y || !m || !d) return raw
  return `${d}/${m}/${y}`
}

function diasAte(value: string | null | undefined): number | null {
  if (!value) return null
  const raw = value.slice(0, 10)
  const [y, m, d] = raw.split('-').map(Number)
  if (!y || !m || !d) return null
  const target = Date.UTC(y, m - 1, d)
  const now = new Date()
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
  const [ty, tm, td] = todayStr.split('-').map(Number)
  const today = Date.UTC(ty, (tm ?? 1) - 1, td ?? 1)
  return Math.round((target - today) / 86_400_000)
}

type IndicadorDef = {
  key: FiltroIndicador
  label: string
  hint: string
  icon: typeof AlertTriangle
  border: string
  iconBg: string
  iconColor: string
}

const INDICADORES: IndicadorDef[] = [
  {
    key: 'atrasoHospital',
    label: 'Atraso no hospital',
    hint: 'Prazo do hospital vencido',
    icon: AlertTriangle,
    border: 'border-l-red-500',
    iconBg: 'bg-red-500/10',
    iconColor: 'text-red-600',
  },
  {
    key: 'atrasoConvenio',
    label: 'Atraso no convênio',
    hint: 'Prazo do convênio vencido',
    icon: FileWarning,
    border: 'border-l-amber-500',
    iconBg: 'bg-amber-500/10',
    iconColor: 'text-amber-600',
  },
  {
    key: 'liminar',
    label: 'Liminar',
    hint: 'Solicitações com liminar',
    icon: Scale,
    border: 'border-l-violet-500',
    iconBg: 'bg-violet-500/10',
    iconColor: 'text-violet-600',
  },
  {
    key: 'parcial',
    label: 'Parcial',
    hint: 'Solicitações parciais',
    icon: SplitSquareVertical,
    border: 'border-l-indigo-500',
    iconBg: 'bg-indigo-500/10',
    iconColor: 'text-indigo-600',
  },
]

type VencimentoLinha = {
  id: string
  paciente: string
  procedimento: string
  hospital: string | null
  vencHospital: string | null
  vencConvenio: string | null
  atrasoHospital: boolean
  atrasoConvenio: boolean
  diasHospital: number
  diasConvenio: number
  solicitacao: SolicitacaoItem['solicitacao']
}

function VencimentosPanel({ items, isLoading }: { items: SolicitacaoItem[]; isLoading: boolean }) {
  const FINALIZADAS: SolicitacaoItem['solicitacao'][] = ['negada', 'cancelada', 'realizada', 'faturada']
  const linhas: VencimentoLinha[] = items
    .filter(
      (i) =>
        !i.rascunho &&
        !FINALIZADAS.includes(i.solicitacao) &&
        (i.vencimentoHospital || i.vencimentoConvenio),
    )
    .map((i) => ({
      id: i.id,
      paciente: i.pacienteNome,
      procedimento: i.procedimento || 'Sem procedimento',
      hospital: i.hospital,
      vencHospital: i.vencimentoHospital ?? null,
      vencConvenio: i.vencimentoConvenio ?? null,
      atrasoHospital: Boolean(i.atrasoHospital),
      atrasoConvenio: Boolean(i.atrasoConvenio),
      diasHospital: i.diasAtrasoHospital ?? 0,
      diasConvenio: i.diasAtrasoConvenio ?? 0,
      solicitacao: i.solicitacao,
    }))
    .sort((a, b) => {
      // Atrasados primeiro; depois pelo vencimento mais próximo.
      const atrasoDiff = Number(b.atrasoHospital || b.atrasoConvenio) - Number(a.atrasoHospital || a.atrasoConvenio)
      if (atrasoDiff !== 0) return atrasoDiff
      const da = a.vencHospital ?? a.vencConvenio ?? '9999-12-31'
      const db = b.vencHospital ?? b.vencConvenio ?? '9999-12-31'
      return da.localeCompare(db)
    })
    .slice(0, 8)

  function selo(data: string | null, atrasado: boolean, dias: number, label: string) {
    if (!data) return null
    const diff = diasAte(data)
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium',
          atrasado
            ? 'border-red-300 bg-red-500/10 text-red-700'
            : diff !== null && diff <= 3
              ? 'border-amber-300 bg-amber-500/10 text-amber-700'
              : 'border-border bg-muted/60 text-muted-foreground',
        )}
        title={label}
      >
        <CalendarDays className="size-3" aria-hidden="true" />
        {label}: {fmtDateOnly(data)}
        {atrasado ? ` · atraso ${dias}d` : diff !== null && diff >= 0 ? ` · ${diff}d` : ''}
      </span>
    )
  }

  return (
    <Card className="gap-0">
      <CardHeader className="border-b pb-4">
        <CardTitle className="text-primary">Vencimentos</CardTitle>
        <CardDescription>
          Prazos do hospital (7 dias úteis) e do convênio (21 dias úteis) a partir da data de envio.
        </CardDescription>
      </CardHeader>
      {isLoading ? (
        <p className="px-6 py-8 text-sm text-muted-foreground">Carregando…</p>
      ) : linhas.length === 0 ? (
        <p className="px-6 py-8 text-sm text-muted-foreground">
          Nenhuma solicitação com data de envio e vencimentos registrados ainda.
        </p>
      ) : (
        <CardContent className="px-0 py-0">
          <ul className="divide-y">
            {linhas.map((l) => (
              <li key={l.id} className="flex flex-col gap-2 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{l.paciente}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {l.procedimento}
                    {l.hospital ? ` · ${l.hospital}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {selo(l.vencHospital, l.atrasoHospital, l.diasHospital, 'Hospital')}
                  {selo(l.vencConvenio, l.atrasoConvenio, l.diasConvenio, 'Convênio')}
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  )
}

export function VisaoGeralPage() {
  const role = useAuth((state) => state.user?.type ?? 'user')
  const isMedico = role === 'medico'

  const cirurgias = useQuery({ queryKey: ['cirurgias'], queryFn: () => api.cirurgias.list() })
  const autorizacoes = useQuery({
    queryKey: ['autorizacoes'],
    queryFn: () => api.autorizacoes.list(),
    enabled: !isMedico,
  })
  const agenda = useQuery({ queryKey: ['agenda'], queryFn: () => api.agenda.list() })
  const resumo = useQuery({
    queryKey: ['cirurgias', 'solicitacoes', 'resumo'],
    queryFn: () => api.cirurgias.solicitacoesResumo(),
  })
  const solicitacoes = useQuery({
    queryKey: ['cirurgias', 'solicitacoes', 'vencimentos'],
    queryFn: () => api.cirurgias.solicitacoes(),
  })

  const proximas = (cirurgias.data ?? [])
    .filter((c) => c.status === 'ativa' && c.dataPrevista)
    .sort((a, b) => +new Date(a.dataPrevista as string) - +new Date(b.dataPrevista as string))
    .slice(0, 5)
    .map((c) => ({
      id: c.id,
      primary: c.procedimento || 'Sem procedimento',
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
        description={
          isMedico
            ? 'Acompanhe os indicadores e vencimentos dos seus próprios processos.'
            : 'Acompanhe os principais indicadores do secretariado médico.'
        }
        actions={
          <Link to={isMedico ? '/cirurgias/nova' : '/cirurgias'} className={cn(buttonVariants(), 'h-9 px-4')}>
            <Plus aria-hidden="true" />
            Nova cirurgia
          </Link>
        }
      />

      <div className="flex flex-col gap-6">
        {!isMedico && <StatCards />}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {INDICADORES.map(({ key, label, hint, icon: Icon, border, iconBg, iconColor }) => (
            <Link
              key={key}
              to={`/cirurgias?filtro=${key}`}
              className={cn(
                'group rounded-xl border border-l-4 bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md',
                border,
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
                  <p className="mt-2 font-heading text-3xl font-semibold text-primary" aria-label={label}>
                    {resumo.isLoading || resumo.isError ? '—' : (resumo.data?.[key] ?? 0)}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground">{hint}</p>
                </div>
                <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-lg', iconBg, iconColor)}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
              </div>
            </Link>
          ))}
        </div>

        <SurgeryPipeline />

        <VencimentosPanel items={solicitacoes.data ?? []} isLoading={solicitacoes.isLoading} />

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
          {!isMedico && (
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
          )}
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
