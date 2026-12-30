import { useMemo, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import * as XLSX from 'xlsx'
import { Download, FileDown, Inbox, Loader2, Plus, Search, SlidersHorizontal } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { EmptyState } from '@/components/empty-state'
import { CirurgiaDrawer, SemaforoDot } from '@/components/cirurgias/drawer'
import { api } from '@/lib/api'
import { printHtml } from '@/lib/print'
import { buildRelatorioCirurgiasHtml, filtrarRealizadasRelatorio } from '@/lib/reports'
import type { RelatorioDados } from '@/lib/types'

const CARDS = [
  { key: 'total', label: 'Total' },
  { key: 'realizadas', label: 'Realizadas' },
  { key: 'faturadas', label: 'Faturadas' },
  { key: 'pagas', label: 'Pagas' },
  { key: 'glosadas', label: 'Glosadas' },
  { key: 'alertas', label: 'Alertas (> 4 meses)' },
] as const

export function RealizadasPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [applied, setApplied] = useState({ search: '', medicoId: '', hospital: '', convenio: '', cobranca: '', alertas: '' })
  const [advanced, setAdvanced] = useState(false)
  const [drawerId, setDrawerId] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [exportError, setExportError] = useState<string | null>(null)

  const resumo = useQuery({ queryKey: ['cirurgias', 'realizadas', 'resumo'], queryFn: () => api.cirurgias.realizadasResumo() })
  const lista = useQuery({
    queryKey: ['cirurgias', 'realizadas', applied],
    queryFn: () => api.cirurgias.realizadas({
      search: applied.search || undefined,
      medicoId: applied.medicoId || undefined,
      hospital: applied.hospital || undefined,
      convenio: applied.convenio || undefined,
      cobranca: applied.cobranca || undefined,
      alertas: applied.alertas || undefined,
    }),
  })
  const medicos = useQuery({ queryKey: ['medicos'], queryFn: () => api.medicos.list() })

  const items = lista.data ?? []
  const hospitais = useMemo(() => [...new Set(items.map((i) => i.hospital).filter(Boolean))] as string[], [items])
  const convenios = useMemo(() => [...new Set(items.map((i) => i.convenio).filter(Boolean))] as string[], [items])

  function reload() {
    void queryClient.invalidateQueries({ queryKey: ['cirurgias'] })
  }

  function apply(patch: Partial<typeof applied>) {
    setApplied((prev) => ({ ...prev, ...patch }))
  }

  async function dadosDoRelatorio(): Promise<RelatorioDados> {
    const base = await api.relatorios.gerar({ tipo: 'cirurgias', medicoId: applied.medicoId || null })
    const cirurgias = filtrarRealizadasRelatorio(base.cirurgias ?? [], {
      search: applied.search,
      hospital: applied.hospital,
      convenio: applied.convenio,
      cobranca: applied.cobranca,
      alertas: applied.alertas,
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

  function exportar() {
    const rows = items.map((i) => ({
      Paciente: i.pacienteNome,
      Convênio: i.convenio ?? '',
      Procedimento: i.procedimento,
      Hospital: i.hospital ?? '',
      Médico: i.medicoNome,
      Tipo: i.tipo,
      OPME: i.temOpme ? 'Sim' : 'Não',
      Cobrança: i.cobranca,
      Status: i.solicitacao,
      Semáforo: `${i.semaforo.cor} — ${i.semaforo.motivo}`,
      'Data realização': i.dataRealizacao ? new Date(i.dataRealizacao).toLocaleDateString('pt-BR') : '',
    }))
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Realizadas')
    XLSX.writeFile(wb, `cirurgias-realizadas-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  async function exportarPdf() {
    setExportError(null)
    setPdfLoading(true)
    try {
      const dados = await dadosDoRelatorio()
      printHtml(buildRelatorioCirurgiasHtml(dados))
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : 'Não foi possível gerar o PDF.')
    } finally {
      setPdfLoading(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Cirurgias Realizadas"
        description="Monitore cirurgias eletivas e de urgência com controle de faturamento."
        actions={
          <>
            <Button variant="outline" className="h-9 px-4" onClick={exportar}>
              <Download aria-hidden="true" />
              Google Sheets
            </Button>
            <Button variant="outline" className="h-9 px-4" disabled={pdfLoading} onClick={() => void exportarPdf()}>
              {pdfLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <FileDown aria-hidden="true" />}
              {pdfLoading ? 'Gerando PDF…' : 'Exportar PDF'}
            </Button>
            <Button className="h-9 px-4" onClick={() => setModalOpen(true)}>
              <Plus aria-hidden="true" />
              Cadastrar Cirurgia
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
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {CARDS.map((card) => (
            <div key={card.key} className="rounded-xl border bg-card p-4 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{card.label}</p>
              <p className="mt-1 font-heading text-2xl font-semibold text-primary">
                {resumo.data ? resumo.data[card.key] : '—'}
              </p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setAdvanced((v) => !v)}>
            <SlidersHorizontal aria-hidden="true" />
            Pesquisa Avançada
          </Button>
          <span className="text-xs text-muted-foreground">Filtros rápidos:</span>
          <FilterSelect label="médico" value={applied.medicoId} onChange={(v) => apply({ medicoId: v })} options={(medicos.data ?? []).map((m) => ({ value: m.id, label: m.nome }))} all="Todos os médicos" />
          <FilterSelect label="hospital" value={applied.hospital} onChange={(v) => apply({ hospital: v })} options={hospitais.map((h) => ({ value: h, label: h }))} all="Todos os hospitais" />
          <FilterSelect label="convênio" value={applied.convenio} onChange={(v) => apply({ convenio: v })} options={convenios.map((c) => ({ value: c, label: c }))} all="Todos os convênios" />
        </div>

        {advanced && (
          <Card className="gap-0 py-0">
            <div className="grid gap-3 p-4 md:grid-cols-4">
              <FilterSelect label="cobrança" value={applied.cobranca} onChange={(v) => apply({ cobranca: v })} options={[{ value: 'pendente', label: 'Pendente' }, { value: 'faturada', label: 'Faturada' }, { value: 'paga', label: 'Paga' }, { value: 'glosada', label: 'Glosada' }]} all="Todas cobranças" />
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={applied.alertas === '1'}
                  onChange={(e) => apply({ alertas: e.target.checked ? '1' : '' })}
                  className="size-4 accent-primary"
                />
                Apenas alertas
              </label>
            </div>
          </Card>
        )}

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            placeholder="Buscar paciente, procedimento…"
            className="h-10 bg-card pl-9"
            value={search}
            onChange={(e) => { setSearch(e.target.value); apply({ search: e.target.value }) }}
          />
        </div>

        {lista.isLoading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Carregando…</p>
        ) : items.length === 0 ? (
          <Card className="gap-0 py-0">
            <EmptyState
              icon={Inbox}
              title="Nenhuma cirurgia encontrada com os filtros atuais"
              description="Ajuste os filtros ou cadastre uma cirurgia realizada."
              className="py-16"
            />
          </Card>
        ) : (
          <Card className="gap-0 py-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/60">
                  <tr>
                    {['Paciente / Convênio', 'Procedimento', 'Hospital', 'Tipo', 'OPME', 'Cobrança', 'Status', 'Semáforo', 'Data Cir.', 'Ações'].map((c) => (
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
                        <p className="text-xs text-muted-foreground">{item.convenio ?? '—'}</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">{item.procedimento}</td>
                      <td className="whitespace-nowrap px-4 py-3">{item.hospital ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{item.tipo === 'urgencia' ? 'Urgência' : 'Eletiva'}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={item.temOpme ? 'secondary' : 'outline'}>{item.temOpme ? 'Sim' : 'Não'}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={item.cobranca === 'paga' ? 'success' : item.cobranca === 'glosada' ? 'destructive' : 'muted'}>
                          {item.cobranca}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs">{item.solicitacao}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <SemaforoDot cor={item.semaforo.cor} motivo={item.semaforo.motivo} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {item.dataRealizacao ? new Date(item.dataRealizacao).toLocaleDateString('pt-BR') : '—'}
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
        )}
      </div>

      <CadastrarModal open={modalOpen} onOpenChange={setModalOpen} onCreated={reload} />
      <CirurgiaDrawer cirurgiaId={drawerId} onClose={() => setDrawerId(null)} onChanged={reload} />
    </>
  )
}

function FilterSelect({ label, value, onChange, options, all }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; all: string }) {
  return (
    <select
      aria-label={label}
      className="h-8 rounded-lg border bg-card px-2 text-xs outline-none"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{all}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  )
}

function CadastrarModal({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void }) {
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
      const created = await api.cirurgias.create({
        pacienteId: String(form.get('pacienteId') ?? ''),
        medicoId: String(form.get('medicoId') ?? ''),
        procedimento: String(form.get('procedimento') ?? ''),
        hospital: String(form.get('hospital') ?? '') || null,
        tipo: (String(form.get('tipo') ?? 'eletiva') === 'urgencia' ? 'urgencia' : 'eletiva') as 'eletiva' | 'urgencia',
        guia: String(form.get('guia') ?? '').trim() || null,
        temOpme,
      })
      // Cadastrar direto como realizada (tela de pós-operatório).
      await api.cirurgias.setSolicitacao(created.id, 'realizada')
      close()
      onCreated()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={(abrir) => (abrir ? onOpenChange(true) : close())} title="Cadastrar Cirurgia" size="lg">
      <form onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4">
        {formError && <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
        <div className="flex flex-col gap-1.5">
          <Label>Paciente</Label>
          <select name="pacienteId" required className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none" defaultValue="">
            <option value="" disabled>Selecione…</option>
            {(pacientes.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.nome}{p.convenio ? ` · ${p.convenio}` : ''}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Médico</Label>
          <select name="medicoId" required className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none" defaultValue="">
            <option value="" disabled>Selecione…</option>
            {(medicos.data ?? []).map((m) => (
              <option key={m.id} value={m.id}>{m.nome} · {m.especialidade}</option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Procedimento</Label>
          <Input name="procedimento" required placeholder="Ex.: Artroplastia de quadril" className="h-10 bg-card" />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Hospital</Label>
            <Input name="hospital" placeholder="Nome do hospital" className="h-10 bg-card" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Tipo</Label>
            <select name="tipo" className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none" defaultValue="eletiva">
              <option value="eletiva">Eletiva</option>
              <option value="urgencia">Urgência</option>
            </select>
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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="cad-guia">Guia / Protocolo</Label>
          <Input id="cad-guia" name="guia" placeholder="Opcional" className="h-10 bg-card" />
        </div>
        <Button type="submit" className="h-11 w-full text-sm" disabled={saving}>
          {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
          {saving ? 'Salvando…' : 'Cadastrar como realizada'}
        </Button>
      </form>
    </Modal>
  )
}
