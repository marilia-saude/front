import { useEffect, useMemo, useState, type DragEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Download, FileDown, Inbox, List, KanbanSquare, Loader2, Plus, Search } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/empty-state'
import { CirurgiaDrawer, SemaforoDot, SOLICITACAO_LABEL } from '@/components/cirurgias/drawer'
import { api } from '@/lib/api'
import { printHtml } from '@/lib/print'
import {
  buildRelatorioCirurgiasHtml,
  exportarRelatorioExcel,
  filtrarCirurgiasRelatorio,
} from '@/lib/reports'
import { statusBadgeStyle, statusSideStyle } from '@/lib/status-colors'
import { SOLICITACAO_STATUS, type FiltroIndicador, type RelatorioDados, type SolicitacaoItem, type SolicitacaoStatus } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'

function fmtDateOnly(value: string | null | undefined): string {
  if (!value) return '—'
  const raw = value.slice(0, 10)
  const [y, m, d] = raw.split('-')
  if (!y || !m || !d) return raw
  return `${d}/${m}/${y}`
}

type Filters = {
  search: string
  solicitacao: string
  medicoId: string
  hospital: string
  convenio: string
  atrasoHospital: boolean
  atrasoConvenio: boolean
  liminar: boolean
  parcial: boolean
}

const EMPTY_FILTERS: Filters = {
  search: '',
  solicitacao: '',
  medicoId: '',
  hospital: '',
  convenio: '',
  atrasoHospital: false,
  atrasoConvenio: false,
  liminar: false,
  parcial: false,
}

const INDICADORES_FILTRO: Array<{ key: FiltroIndicador; label: string; activeClass: string }> = [
  { key: 'atrasoHospital', label: 'Atraso no hospital', activeClass: 'border-red-400 bg-red-500/10 text-red-700' },
  { key: 'atrasoConvenio', label: 'Atraso no convênio', activeClass: 'border-amber-400 bg-amber-500/10 text-amber-700' },
  { key: 'liminar', label: 'Liminar', activeClass: 'border-violet-400 bg-violet-500/10 text-violet-700' },
  { key: 'parcial', label: 'Parcial', activeClass: 'border-indigo-400 bg-indigo-500/10 text-indigo-700' },
]

function filtersFromParam(filtro: string | null): Filters {
  if (!filtro) return EMPTY_FILTERS
  if (filtro === 'atrasoHospital' || filtro === 'atrasoConvenio' || filtro === 'liminar' || filtro === 'parcial') {
    return { ...EMPTY_FILTERS, [filtro]: true }
  }
  if (SOLICITACAO_STATUS.includes(filtro as SolicitacaoStatus)) {
    return { ...EMPTY_FILTERS, solicitacao: filtro }
  }
  return EMPTY_FILTERS
}

export function CirurgiasPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const role = useAuth((state) => state.user?.type ?? 'user')
  const isMedico = role === 'medico'
  const canExport = role === 'admin' || role === 'user'
  const [view, setView] = useState<'lista' | 'kanban'>('lista')
  const initial = filtersFromParam(searchParams.get('filtro'))
  const [filters, setFilters] = useState<Filters>(initial)
  const [applied, setApplied] = useState<Filters>(initial)
  const [drawerId, setDrawerId] = useState<string | null>(null)
  const [exportando, setExportando] = useState<'pdf' | 'xlsx' | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const filtroParam = searchParams.get('filtro')
  useEffect(() => {
    const next = filtersFromParam(filtroParam)
    setFilters(next)
    setApplied(next)
  }, [filtroParam])

  const resumo = useQuery({ queryKey: ['cirurgias', 'solicitacoes', 'resumo'], queryFn: () => api.cirurgias.solicitacoesResumo() })
  const lista = useQuery({
    queryKey: ['cirurgias', 'solicitacoes', applied],
    queryFn: () => api.cirurgias.solicitacoes({
      search: applied.search || undefined,
      solicitacao: applied.solicitacao || undefined,
      medicoId: applied.medicoId || undefined,
      hospital: applied.hospital || undefined,
      convenio: applied.convenio || undefined,
      atrasoHospital: applied.atrasoHospital ? '1' : undefined,
      atrasoConvenio: applied.atrasoConvenio ? '1' : undefined,
      liminar: applied.liminar ? '1' : undefined,
      parcial: applied.parcial ? '1' : undefined,
    }),
  })
  const medicos = useQuery({ queryKey: ['medicos'], queryFn: () => api.medicos.list(), enabled: !isMedico })

  const items = lista.data ?? []
  const hospitais = useMemo(() => [...new Set(items.map((i) => i.hospital).filter(Boolean))] as string[], [items])
  const convenios = useMemo(() => [...new Set(items.map((i) => i.convenio).filter(Boolean))] as string[], [items])

  function reload() {
    void queryClient.invalidateQueries({ queryKey: ['cirurgias'] })
  }

  function applyStatus(s: SolicitacaoStatus) {
    const next = { ...filters, solicitacao: filters.solicitacao === s ? '' : s }
    setFilters(next)
    setApplied(next)
  }

  function toggleIndicador(key: FiltroIndicador) {
    const next = { ...filters, [key]: !filters[key] }
    setFilters(next)
    setApplied(next)
  }

  function onDropColumn(solicitacao: SolicitacaoStatus, event: DragEvent) {
    event.preventDefault()
    if (isMedico) return
    const id = event.dataTransfer.getData('text/cirurgia-id')
    if (!id) return
    setExportError(null)
    void api.cirurgias
      .setSolicitacao(id, solicitacao)
      .then(reload)
      .catch((cause) =>
        setExportError(cause instanceof Error ? cause.message : 'Não foi possível mover a solicitação.'),
      )
  }

  /** Monta os dados do relatório respeitando todos os filtros aplicados na tela. */
  async function dadosDoRelatorio(): Promise<RelatorioDados> {
    const base = await api.relatorios.gerar({ tipo: 'cirurgias', medicoId: applied.medicoId || null })
    const cirurgias = filtrarCirurgiasRelatorio(base.cirurgias ?? [], {
      search: applied.search,
      solicitacao: applied.solicitacao,
      hospital: applied.hospital,
      convenio: applied.convenio,
    })
    return {
      ...base,
      cirurgias,
      resumo: {
        ...base.resumo,
        totalCirurgias: cirurgias.length,
        totalOpme: cirurgias.filter((c) => c.temOpme).length,
      },
    }
  }

  async function exportarPdf() {
    setExportError(null)
    setExportando('pdf')
    try {
      const dados = await dadosDoRelatorio()
      printHtml(buildRelatorioCirurgiasHtml(dados))
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : 'Não foi possível gerar o PDF.')
    } finally {
      setExportando(null)
    }
  }

  async function exportarXlsx() {
    setExportError(null)
    setExportando('xlsx')
    try {
      const dados = await dadosDoRelatorio()
      exportarRelatorioExcel(dados, `solicitacoes-${new Date().toISOString().slice(0, 10)}.xlsx`)
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : 'Não foi possível gerar a planilha.')
    } finally {
      setExportando(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Solicitações Cirúrgicas"
        description={`${resumo.data?.total ?? 0} solicitações no total`}
        actions={
          <>
            {canExport && (
              <Button variant="outline" className="h-9 px-4" disabled={exportando !== null} onClick={() => void exportarPdf()}>
                {exportando === 'pdf' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}
                {exportando === 'pdf' ? 'Gerando PDF…' : 'Exportar PDF'}
              </Button>
            )}
            <Button className="h-9 px-4" onClick={() => navigate('/cirurgias/nova')}>
              <Plus aria-hidden="true" />
              Nova Solicitação
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-5">
        {exportError ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {exportError}
          </p>
        ) : null}
        {(resumo.data?.validadesVencendo ?? 0) > 0 && (
          <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-300">
            Atenção: {resumo.data?.validadesVencendo} autorização(ões) vencida(s) ou vencendo em até 15 dias.
          </p>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
          {SOLICITACAO_STATUS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => applyStatus(s)}
              style={statusSideStyle(s)}
              className={cn(
                'rounded-xl border border-l-4 bg-card p-4 text-left shadow-sm transition hover:shadow',
                applied.solicitacao === s && 'ring-2 ring-primary',
              )}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {SOLICITACAO_LABEL[s]}
              </p>
              <p className="mt-1 font-heading text-2xl font-semibold text-primary">
                {resumo.isError ? '—' : (resumo.data?.totais[s] ?? '—')}
              </p>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {INDICADORES_FILTRO.map(({ key, label, activeClass }) => (
            <button
              key={key}
              type="button"
              onClick={() => toggleIndicador(key)}
              aria-pressed={applied[key]}
              className={cn(
                'inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition',
                applied[key]
                  ? activeClass
                  : 'border-input bg-card text-muted-foreground hover:text-foreground',
              )}
            >
              {label}
              <span className="rounded-full bg-background/70 px-1.5 py-0.5 text-[11px] font-semibold">
                {resumo.isError ? '—' : (resumo.data?.[key] ?? 0)}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border bg-card p-1">
            <Button size="sm" variant={view === 'lista' ? 'secondary' : 'ghost'} onClick={() => setView('lista')}>
              <List aria-hidden="true" />
              Lista
            </Button>
            <Button size="sm" variant={view === 'kanban' ? 'secondary' : 'ghost'} onClick={() => setView('kanban')}>
              <KanbanSquare aria-hidden="true" />
              Kanban
            </Button>
          </div>

          <div className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              placeholder="Buscar por paciente, procedimento ou convênio…"
              className="h-9 bg-card pl-9"
              value={filters.search}
              onChange={(e) => { const v = { ...filters, search: e.target.value }; setFilters(v); setApplied(v) }}
            />
          </div>

          <select
            aria-label="Status"
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
            value={filters.solicitacao}
            onChange={(e) => { const v = { ...filters, solicitacao: e.target.value }; setFilters(v); setApplied(v) }}
          >
            <option value="">Todos os status</option>
            {SOLICITACAO_STATUS.map((s) => (
              <option key={s} value={s}>{SOLICITACAO_LABEL[s]}</option>
            ))}
          </select>

          {!isMedico && (
            <select
              aria-label="Médico"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={filters.medicoId}
              onChange={(e) => { const v = { ...filters, medicoId: e.target.value }; setFilters(v); setApplied(v) }}
            >
              <option value="">Todos os médicos</option>
              {(medicos.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>{m.nome}</option>
              ))}
            </select>
          )}

          <select
            aria-label="Hospital"
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
            value={filters.hospital}
            onChange={(e) => { const v = { ...filters, hospital: e.target.value }; setFilters(v); setApplied(v) }}
          >
            <option value="">Todos os hospitais</option>
            {hospitais.map((h) => (
              <option key={h} value={h}>{h}</option>
            ))}
          </select>

          <select
            aria-label="Convênio"
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
            value={filters.convenio}
            onChange={(e) => { const v = { ...filters, convenio: e.target.value }; setFilters(v); setApplied(v) }}
          >
            <option value="">Todos os convênios</option>
            {convenios.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {canExport && (
            <Button variant="outline" size="sm" disabled={exportando !== null} onClick={() => void exportarXlsx()}>
              {exportando === 'xlsx' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
              Planilha
            </Button>
          )}
        </div>

        {lista.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Carregando…</p>
        ) : lista.isError ? (
          <Card className="gap-0 py-0">
            <EmptyState
              icon={Inbox}
              title="Não foi possível carregar as solicitações"
              description="Verifique sua conexão e tente novamente."
              className="py-16"
            />
          </Card>
        ) : items.length === 0 ? (
          <Card className="gap-0 py-0">
            <EmptyState
              icon={Inbox}
              title="Nenhuma solicitação encontrada"
              description="Ajuste os filtros ou registre uma nova solicitação."
              className="py-16"
            />
          </Card>
        ) : view === 'lista' ? (
          <Card className="gap-0 py-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/60">
                  <tr>
                    {[
                      'Paciente / Convênio',
                      'Procedimento',
                      'Hospital',
                      'Médico',
                      'Data de envio',
                      'Venc. hospital',
                      'Venc. convênio',
                      'Status',
                      'Etapa (dias)',
                      'Ações',
                    ].map((c) => (
                      <th key={c} scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-t align-top">
                      <td className="px-4 py-3">
                        <p className="font-medium">{item.pacienteNome}</p>
                        <p className="text-xs text-muted-foreground">{item.convenio ?? 'Sem convênio'}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{item.procedimento || '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{item.hospital ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{item.medicoNome}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        {fmtDateOnly(item.dataEntrada)}
                      </td>
                      <td
                        className={cn(
                          'whitespace-nowrap px-4 py-3 text-xs',
                          item.atrasoHospital ? 'font-semibold text-red-600' : 'text-muted-foreground',
                        )}
                      >
                        {fmtDateOnly(item.vencimentoHospital)}
                        {item.atrasoHospital ? (
                          <span className="ml-1 inline-flex rounded-full bg-red-500/10 px-1.5 py-0.5 text-[10px] font-semibold">
                            atraso {item.diasAtrasoHospital}d
                          </span>
                        ) : null}
                      </td>
                      <td
                        className={cn(
                          'whitespace-nowrap px-4 py-3 text-xs',
                          item.atrasoConvenio ? 'font-semibold text-amber-700' : 'text-muted-foreground',
                        )}
                      >
                        {fmtDateOnly(item.vencimentoConvenio)}
                        {item.atrasoConvenio ? (
                          <span className="ml-1 inline-flex rounded-full bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold">
                            atraso {item.diasAtrasoConvenio}d
                          </span>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge style={statusBadgeStyle(item.solicitacao)}>{SOLICITACAO_LABEL[item.solicitacao]}</Badge>
                        {item.rascunho && (
                          <Badge variant="muted" className="ml-1">Rascunho</Badge>
                        )}
                        {item.liminar && (
                          <Badge className="ml-1 border-violet-300 bg-violet-500/10 text-violet-700">Liminar</Badge>
                        )}
                        {item.parcial && (
                          <Badge className="ml-1 border-indigo-300 bg-indigo-500/10 text-indigo-700">Parcial</Badge>
                        )}
                        {item.atrasoHospital && (
                          <Badge className="ml-1 border-red-300 bg-red-500/10 text-red-700">Atraso hospital</Badge>
                        )}
                        {item.atrasoConvenio && (
                          <Badge className="ml-1 border-amber-300 bg-amber-500/10 text-amber-700">Atraso convênio</Badge>
                        )}
                        {item.temAutorizacaoPendente && (
                          <p className="mt-1 text-xs text-amber-600">Aguard. convênio</p>
                        )}
                        {item.temOpme && (
                          <Badge className="ml-1 border-transparent font-semibold" style={{ backgroundColor: '#1FAD7D', color: '#04241A' }}>
                            OPME: Sim
                          </Badge>
                        )}
                        {item.alertaValidade && (
                          <p className="mt-1 text-xs font-medium text-red-600">{item.alertaValidade}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                        {item.diasNaEtapa}d nesta etapa
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Button size="sm" variant="secondary" onClick={() => setDrawerId(item.id)}>
                          Detalhes
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {SOLICITACAO_STATUS.map((s) => {
              const cards = items.filter((i) => i.solicitacao === s)
              return (
                <div
                  key={s}
                  className="w-64 shrink-0 rounded-xl border bg-muted/40 p-2"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => onDropColumn(s, e)}
                >
                  <p
                    className="flex items-center justify-between rounded-lg px-2 py-1 text-xs font-semibold uppercase tracking-wide"
                    style={statusBadgeStyle(s)}
                  >
                    {SOLICITACAO_LABEL[s]}
                    <span className="rounded-full bg-card/90 px-2 py-0.5 text-foreground">{cards.length}</span>
                  </p>
                  <div className="mt-1 flex max-h-[55vh] flex-col gap-2 overflow-y-auto">
                    {cards.map((item) => (
                      <KanbanCard key={item.id} item={item} onOpen={() => setDrawerId(item.id)} />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <CirurgiaDrawer cirurgiaId={drawerId} onClose={() => setDrawerId(null)} onChanged={reload} />
    </>
  )
}

function KanbanCard({ item, onOpen }: { item: SolicitacaoItem; onOpen: () => void }) {
  function onDragStart(event: DragEvent) {
    event.dataTransfer.setData('text/cirurgia-id', item.id)
    event.dataTransfer.effectAllowed = 'move'
  }

  return (
    <button
      type="button"
      draggable
      onDragStart={onDragStart}
      onClick={onOpen}
      style={statusSideStyle(item.solicitacao)}
      className="rounded-lg border border-l-4 bg-card p-3 text-left shadow-sm transition hover:shadow"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="truncate text-sm font-medium">{item.procedimento || 'Sem procedimento'}</p>
        <Badge style={statusBadgeStyle(item.solicitacao)}>{SOLICITACAO_LABEL[item.solicitacao]}</Badge>
      </div>
      <p className="truncate text-xs text-muted-foreground">{item.pacienteNome} · {item.convenio ?? '—'}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground">
        {item.medicoNome}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-1">
        {item.temOpme ? (
          <Badge className="border-transparent font-semibold" style={{ backgroundColor: '#1FAD7D', color: '#04241A' }}>
            OPME: Sim
          </Badge>
        ) : null}
        {item.atrasoHospital ? <Badge className="border-red-300 bg-red-500/10 text-red-700">Atraso hospital</Badge> : null}
        {item.atrasoConvenio ? <Badge className="border-amber-300 bg-amber-500/10 text-amber-700">Atraso convênio</Badge> : null}
        {item.liminar ? <Badge className="border-violet-300 bg-violet-500/10 text-violet-700">Liminar</Badge> : null}
        {item.parcial ? <Badge className="border-indigo-300 bg-indigo-500/10 text-indigo-700">Parcial</Badge> : null}
      </div>
      <div className="mt-2">
        <SemaforoDot cor={item.semaforo.cor} motivo={item.semaforo.motivo} />
      </div>
    </button>
  )
}
