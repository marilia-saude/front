import { useMemo, useState, type DragEvent, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, FileDown, Inbox, List, KanbanSquare, Loader2, Plus, Search } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { EmptyState } from '@/components/empty-state'
import { CirurgiaDrawer, SemaforoDot, SOLICITACAO_LABEL } from '@/components/cirurgias/drawer'
import { api } from '@/lib/api'
import { printHtml } from '@/lib/print'
import {
  buildRelatorioCirurgiasHtml,
  exportarRelatorioExcel,
  filtrarCirurgiasRelatorio,
} from '@/lib/reports'
import { SOLICITACAO_STATUS, type RelatorioDados, type SolicitacaoItem, type SolicitacaoStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

const STATUS_COLOR: Record<SolicitacaoStatus, string> = {
  pendente: 'border-l-amber-500',
  em_analise: 'border-l-blue-500',
  aguard_doc: 'border-l-purple-500',
  autorizada: 'border-l-emerald-500',
  docs_enviados: 'border-l-indigo-500',
  docs_recebidos: 'border-l-teal-500',
  realizada: 'border-l-cyan-600',
  faturada: 'border-l-orange-500',
  negada: 'border-l-red-500',
  cancelada: 'border-l-zinc-400',
}

type Filters = { search: string; solicitacao: string; medicoId: string; hospital: string; convenio: string }

const EMPTY_FILTERS: Filters = { search: '', solicitacao: '', medicoId: '', hospital: '', convenio: '' }

export function CirurgiasPage() {
  const queryClient = useQueryClient()
  const [view, setView] = useState<'lista' | 'kanban'>('lista')
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [applied, setApplied] = useState<Filters>(EMPTY_FILTERS)
  const [drawerId, setDrawerId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [exportando, setExportando] = useState<'pdf' | 'xlsx' | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)

  const resumo = useQuery({ queryKey: ['cirurgias', 'solicitacoes', 'resumo'], queryFn: () => api.cirurgias.solicitacoesResumo() })
  const lista = useQuery({
    queryKey: ['cirurgias', 'solicitacoes', applied],
    queryFn: () => api.cirurgias.solicitacoes({
      search: applied.search || undefined,
      solicitacao: applied.solicitacao || undefined,
      medicoId: applied.medicoId || undefined,
      hospital: applied.hospital || undefined,
      convenio: applied.convenio || undefined,
    }),
  })
  const medicos = useQuery({ queryKey: ['medicos'], queryFn: () => api.medicos.list() })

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

  function onDropColumn(solicitacao: SolicitacaoStatus, event: DragEvent) {
    event.preventDefault()
    const id = event.dataTransfer.getData('text/cirurgia-id')
    if (!id) return
    void api.cirurgias.setSolicitacao(id, solicitacao).then(reload)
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
            <Button variant="outline" className="h-9 px-4" disabled={exportando !== null} onClick={() => void exportarPdf()}>
              {exportando === 'pdf' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}
              {exportando === 'pdf' ? 'Gerando PDF…' : 'Exportar PDF'}
            </Button>
            <Button className="h-9 px-4" onClick={() => setModalOpen(true)}>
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
              className={cn(
                'rounded-xl border border-l-4 bg-card p-4 text-left shadow-sm transition hover:shadow',
                STATUS_COLOR[s],
                applied.solicitacao === s && 'ring-2 ring-primary',
              )}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                {SOLICITACAO_LABEL[s]}
              </p>
              <p className="mt-1 font-heading text-2xl font-semibold text-primary">
                {resumo.data?.totais[s] ?? '—'}
              </p>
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

          <Button variant="outline" size="sm" disabled={exportando !== null} onClick={() => void exportarXlsx()}>
            {exportando === 'xlsx' ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
            Planilha
          </Button>
        </div>

        {lista.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Carregando…</p>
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
                    {['Paciente / Convênio', 'Procedimento', 'Hospital', 'Médico', 'Status', 'Etapa (dias)', 'Ações'].map((c) => (
                      <th key={c} scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id} className="border-t">
                      <td className="px-4 py-3">
                        <p className="font-medium">{item.pacienteNome}</p>
                        <p className="text-xs text-muted-foreground">{item.convenio ?? 'Sem convênio'}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{item.procedimento}</td>
                      <td className="whitespace-nowrap px-4 py-3">{item.hospital ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{item.medicoNome}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge>{SOLICITACAO_LABEL[item.solicitacao]}</Badge>
                        {item.temAutorizacaoPendente && (
                          <p className="mt-1 text-xs text-amber-600">Aguard. convênio</p>
                        )}
                        {item.temOpme && (
                          <p className="mt-1 text-xs font-medium text-primary">OPME: Sim</p>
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
                  <p className="flex items-center justify-between px-2 py-1 text-xs font-semibold uppercase tracking-wide">
                    {SOLICITACAO_LABEL[s]}
                    <span className="rounded-full bg-card px-2 py-0.5">{cards.length}</span>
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

      <NovaSolicitacaoModal open={modalOpen} onOpenChange={setModalOpen} onCreated={reload} />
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
      className="rounded-lg border bg-card p-3 text-left shadow-sm transition hover:shadow"
    >
      <p className="truncate text-sm font-medium">{item.procedimento}</p>
      <p className="truncate text-xs text-muted-foreground">{item.pacienteNome} · {item.convenio ?? '—'}</p>
      <p className="mt-1 truncate text-xs text-muted-foreground">
        {item.medicoNome}
        {item.temOpme ? ' · OPME: Sim' : ''}
      </p>
      <div className="mt-2">
        <SemaforoDot cor={item.semaforo.cor} motivo={item.semaforo.motivo} />
      </div>
    </button>
  )
}

function NovaSolicitacaoModal({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void }) {
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [temOpme, setTemOpme] = useState(false)
  const pacientes = useQuery({ queryKey: ['pacientes'], queryFn: () => api.pacientes.list(), enabled: open })
  const medicos = useQuery({ queryKey: ['medicos'], queryFn: () => api.medicos.list(), enabled: open })

  function close() {
    setFormError(null)
    setTemOpme(false)
    onOpenChange(false)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      const form = new FormData(event.currentTarget)
      await api.cirurgias.create({
        pacienteId: String(form.get('pacienteId') ?? ''),
        medicoId: String(form.get('medicoId') ?? ''),
        procedimento: String(form.get('procedimento') ?? ''),
        hospital: String(form.get('hospital') ?? '') || null,
        dataPrevista: String(form.get('dataPrevista') ?? '') || null,
        tipo: String(form.get('tipo') ?? 'eletiva'),
        guia: String(form.get('guia') ?? '').trim() || null,
        temOpme,
      })
      close()
      onCreated()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={(abrir) => (abrir ? onOpenChange(true) : close())} title="Nova Solicitação" size="lg">
      <form onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
        {formError && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ns-paciente">Paciente</Label>
          <select id="ns-paciente" name="pacienteId" required className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none" defaultValue="">
            <option value="" disabled>Selecione…</option>
            {(pacientes.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.nome}{p.convenio ? ` · ${p.convenio}` : ''}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ns-medico">Médico</Label>
          <select id="ns-medico" name="medicoId" required className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none" defaultValue="">
            <option value="" disabled>Selecione…</option>
            {(medicos.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>{m.nome} · {m.especialidade}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ns-proc">Procedimento</Label>
          <Input id="ns-proc" name="procedimento" required placeholder="Ex.: Artroplastia de quadril" className="h-10 bg-card" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ns-hosp">Hospital</Label>
            <Input id="ns-hosp" name="hospital" placeholder="Nome do hospital" className="h-10 bg-card" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ns-tipo">Tipo</Label>
            <select id="ns-tipo" name="tipo" className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none" defaultValue="eletiva">
              <option value="eletiva">Eletiva</option>
              <option value="urgencia">Urgência</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ns-data">Data prevista</Label>
            <Input id="ns-data" name="dataPrevista" type="date" className="h-10 bg-card" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ns-guia">Guia / Protocolo</Label>
            <Input id="ns-guia" name="guia" placeholder="Opcional" className="h-10 bg-card" />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Essa cirurgia tem OPME (órtese, prótese ou material especial)?</Label>
          <div className="flex gap-2" role="group" aria-label="Cirurgia tem OPME">
            <Button
              type="button"
              variant={temOpme ? 'default' : 'outline'}
              className="h-10 flex-1"
              aria-pressed={temOpme}
              onClick={() => setTemOpme(true)}
            >
              Sim
            </Button>
            <Button
              type="button"
              variant={!temOpme ? 'default' : 'outline'}
              className="h-10 flex-1"
              aria-pressed={!temOpme}
              onClick={() => setTemOpme(false)}
            >
              Não
            </Button>
          </div>
        </div>
        <Button type="submit" className="h-11 w-full text-sm" disabled={saving}>
          {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
          {saving ? 'Salvando…' : 'Criar solicitação'}
        </Button>
      </form>
    </Modal>
  )
}
