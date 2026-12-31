import { useMemo, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, CalendarDays, Loader2, Plus, Search } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { DangerZone } from '@/components/modules/record-dialog'
import { api } from '@/lib/api'
import { fmtDateBR, fmtDateTimeBR } from '@/lib/reports'
import type { Agendamento, Bloqueio, Medico, SolicitacaoItem } from '@/lib/types'
import { useAuth } from '@/stores/auth'

const TURNO_LABEL: Record<string, string> = { manha: 'Manhã', tarde: 'Tarde', dia: 'Dia todo' }
const STATUS_AGENDAMENTO_LABEL: Record<string, string> = {
  agendado: 'Agendado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
}

function normalizar(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function hojeISO(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function statusBloqueio(b: Bloqueio): 'encerrado' | 'vigente' | 'agendado' {
  const hoje = hojeISO()
  const inicio = b.dataInicioLabel ?? fmtDateBR(b.dataInicio ?? b.data).split('/').reverse().join('-')
  const fim = b.dataFimLabel ?? fmtDateBR(b.dataFim ?? b.data).split('/').reverse().join('-')
  if (fim && fim < hoje) return 'encerrado'
  if (inicio && inicio > hoje) return 'agendado'
  return 'vigente'
}

export function AgendaPage() {
  return (
    <div className="flex flex-col gap-10">
      <Agendamentos />
      <Bloqueios />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Agendamentos (compromissos vinculados a cirurgias)
// ---------------------------------------------------------------------------

function Agendamentos() {
  const queryClient = useQueryClient()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'
  const isMedico = type === 'medico'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [medicoFilter, setMedicoFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [detail, setDetail] = useState<Agendamento | null>(null)
  const [acting, setActing] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const medicos = useQuery({ queryKey: ['medicos', 'todos'], queryFn: () => api.medicos.list(), enabled: !isMedico })
  const cirurgias = useQuery({ queryKey: ['cirurgias', 'solicitacoes'], queryFn: () => api.cirurgias.solicitacoes() })
  const lista = useQuery({
    queryKey: ['agenda', 'lista', medicoFilter],
    queryFn: () => api.agenda.list({ medicoId: medicoFilter || undefined }),
  })

  const todos = lista.data ?? []
  const items = useMemo(() => {
    const termo = normalizar(search)
    return todos.filter((a) => {
      if (statusFilter && a.status !== statusFilter) return false
      if (!termo) return true
      return normalizar([a.pacienteNome, a.medicoNome, a.procedimento, a.sala, a.observacoes].join(' ')).includes(termo)
    })
  }, [todos, search, statusFilter])
  const filtrando = Boolean(search || statusFilter || medicoFilter)

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: ['agenda'] })
  }

  async function mudarStatus(agendamento: Agendamento, status: 'agendado' | 'realizado' | 'cancelado') {
    setActionError(null)
    setActing(true)
    try {
      await api.agenda.setStatus(agendamento.id, status)
      await reload()
      setDetail((atual) => (atual && atual.id === agendamento.id ? { ...atual, status } : atual))
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Não foi possível atualizar o compromisso.')
    } finally {
      setActing(false)
    }
  }

  return (
    <section>
      <PageHeader
        title="Agenda"
        description="Consultas, cirurgias e compromissos dos médicos atendidos."
        actions={
          canWrite ? (
            <Button className="h-9 px-4" onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />
              Novo compromisso
            </Button>
          ) : undefined
        }
      />

      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
          <div className="relative md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Buscar compromissos"
              placeholder="Buscar por paciente, médico, procedimento…"
              className="h-9 bg-background pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            <select
              aria-label="Filtrar por status"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              <option value="">Todos os status</option>
              <option value="agendado">Agendado</option>
              <option value="realizado">Realizado</option>
              <option value="cancelado">Cancelado</option>
            </select>
            {!isMedico && (
              <select
                aria-label="Filtrar por médico"
                className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
                value={medicoFilter}
                onChange={(event) => setMedicoFilter(event.target.value)}
              >
                <option value="">Todos os médicos</option>
                {(medicos.data ?? []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            )}
            {filtrando ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setStatusFilter('')
                  setMedicoFilter('')
                }}
              >
                Limpar filtros
              </Button>
            ) : null}
          </div>
        </div>

        {actionError ? <p className="border-b bg-destructive/10 px-4 py-2 text-sm text-destructive">{actionError}</p> : null}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {['Data', 'Horário', 'Paciente', 'Médico', 'Procedimento', 'Local', 'Status', 'Ações'].map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lista.isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Carregando…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      icon={CalendarDays}
                      title={filtrando ? 'Nenhum compromisso encontrado com os filtros atuais' : 'Nenhum compromisso agendado'}
                      description={
                        filtrando
                          ? 'Ajuste a busca ou os filtros.'
                          : 'Os compromissos registrados serão exibidos nesta agenda.'
                      }
                      className="py-16"
                    />
                  </td>
                </tr>
              ) : (
                items.map((a) => {
                  const date = new Date(a.data)
                  const invalida = Number.isNaN(date.getTime())
                  return (
                    <tr key={a.id} className="border-t">
                      <td className="whitespace-nowrap px-4 py-3">{invalida ? '—' : date.toLocaleDateString('pt-BR')}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {invalida ? '—' : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td className="px-4 py-3 font-medium">{a.pacienteNome ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{a.medicoNome ?? '—'}</td>
                      <td className="px-4 py-3">{a.procedimento ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">{a.sala ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge
                          variant={a.status === 'realizado' ? 'success' : a.status === 'cancelado' ? 'destructive' : 'muted'}
                        >
                          {STATUS_AGENDAMENTO_LABEL[a.status] ?? a.status}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Button size="sm" variant="secondary" onClick={() => setDetail(a)}>
                          Detalhes
                        </Button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
          <span>{items.length} registro(s)</span>
          <span>Dados carregados da API</span>
        </div>
      </Card>

      <NovoCompromissoModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        cirurgias={cirurgias.data ?? []}
        onCreated={async () => {
          await reload()
        }}
      />

      <Modal
        open={detail !== null}
        onOpenChange={(open) => {
          if (!open) setDetail(null)
        }}
        title="Detalhes do compromisso"
        size="lg"
      >
        {detail ? (
          <div className="flex flex-col gap-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ['Data e hora', fmtDateTimeBR(detail.data) || '—'],
                ['Paciente', detail.pacienteNome ?? '—'],
                ['Médico', detail.medicoNome ?? '—'],
                ['Procedimento', detail.procedimento ?? '—'],
                ['Local / Sala', detail.sala ?? '—'],
                ['Status', STATUS_AGENDAMENTO_LABEL[detail.status] ?? detail.status],
                ['Observações', detail.observacoes ?? '—'],
              ].map(([label, valor]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-sm">{valor}</dd>
                </div>
              ))}
            </dl>
            {canWrite ? (
              <div className="flex flex-wrap gap-2">
                {detail.status !== 'realizado' ? (
                  <Button size="sm" variant="secondary" disabled={acting} onClick={() => void mudarStatus(detail, 'realizado')}>
                    Marcar realizado
                  </Button>
                ) : null}
                {detail.status !== 'cancelado' ? (
                  <Button size="sm" variant="ghost" disabled={acting} onClick={() => void mudarStatus(detail, 'cancelado')}>
                    Cancelar
                  </Button>
                ) : null}
                {detail.status !== 'agendado' ? (
                  <Button size="sm" variant="outline" disabled={acting} onClick={() => void mudarStatus(detail, 'agendado')}>
                    Reabrir (agendado)
                  </Button>
                ) : null}
              </div>
            ) : null}
            {type === 'admin' ? (
              <DangerZone
                description="Remove o compromisso da agenda. A cirurgia não é excluída. A exclusão é permanente."
                buttonLabel="Excluir compromisso"
                onDelete={async () => {
                  await api.agenda.remove(detail.id)
                  setDetail(null)
                  await reload()
                }}
              />
            ) : null}
          </div>
        ) : null}
      </Modal>
    </section>
  )
}

function NovoCompromissoModal({
  open,
  onOpenChange,
  cirurgias,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  cirurgias: SolicitacaoItem[]
  onCreated: () => Promise<void>
}) {
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function close() {
    setFormError(null)
    onOpenChange(false)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      const form = new FormData(event.currentTarget)
      const dataRaw = String(form.get('data') ?? '')
      await api.agenda.create({
        cirurgiaId: String(form.get('cirurgiaId') ?? ''),
        data: dataRaw ? new Date(dataRaw).toISOString() : '',
        sala: String(form.get('sala') ?? '').trim() || null,
        observacoes: String(form.get('observacoes') ?? '').trim() || null,
      })
      await onCreated()
      close()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={(abrir) => (abrir ? onOpenChange(true) : close())} title="Novo compromisso" size="lg">
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        {formError ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p> : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ag-cirurgia">
            Cirurgia <span className="text-destructive">*</span>
          </Label>
          <select
            id="ag-cirurgia"
            name="cirurgiaId"
            required
            defaultValue=""
            className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
          >
            <option value="" disabled>
              Selecione a paciente / procedimento…
            </option>
            {cirurgias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.pacienteNome} · {c.procedimento} · {c.medicoNome}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">
            {cirurgias.length === 0
              ? 'Nenhuma cirurgia cadastrada. Registre uma solicitação em Cirurgias primeiro.'
              : 'Escolha pelo nome da paciente e procedimento — não é necessário informar IDs.'}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ag-data">
              Data e hora <span className="text-destructive">*</span>
            </Label>
            <Input id="ag-data" name="data" type="datetime-local" required className="h-10 bg-card" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ag-sala">Local / Sala</Label>
            <Input id="ag-sala" name="sala" placeholder="Ex.: Sala 3" className="h-10 bg-card" />
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ag-obs">Observações</Label>
          <Input id="ag-obs" name="observacoes" placeholder="Detalhes do compromisso" className="h-10 bg-card" />
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1 text-sm" onClick={close} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" className="h-11 flex-1 text-sm" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {saving ? 'Salvando…' : 'Salvar'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------------------
// Bloqueios por médico + período
// ---------------------------------------------------------------------------

function Bloqueios() {
  const queryClient = useQueryClient()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'

  const [modalOpen, setModalOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [mostrarEncerrados, setMostrarEncerrados] = useState(false)
  const [removing, setRemoving] = useState<Bloqueio | null>(null)
  const [removeError, setRemoveError] = useState<string | null>(null)
  const [removingBusy, setRemovingBusy] = useState(false)

  const isMedico = type === 'medico'
  const bloqueios = useQuery({ queryKey: ['bloqueios'], queryFn: () => api.agenda.bloqueios.list() })
  const medicos = useQuery({ queryKey: ['medicos', 'todos'], queryFn: () => api.medicos.list(), enabled: !isMedico })

  const todos = useMemo(
    () =>
      [...(bloqueios.data ?? [])].sort((a, b) => {
        const fa = a.dataFimLabel ?? a.dataFim ?? a.data
        const fb = b.dataFimLabel ?? b.dataFim ?? b.data
        return String(fb).localeCompare(String(fa))
      }),
    [bloqueios.data],
  )
  const items = useMemo(
    () => (mostrarEncerrados ? todos : todos.filter((b) => statusBloqueio(b) !== 'encerrado')),
    [todos, mostrarEncerrados],
  )

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: ['bloqueios'] })
  }

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const form = new FormData(event.currentTarget)
    const medicoId = String(form.get('medicoId') ?? '')
    const dataInicio = String(form.get('dataInicio') ?? '')
    const dataFim = String(form.get('dataFim') ?? '')
    if (!medicoId) {
      setFormError('Selecione o médico do bloqueio.')
      return
    }
    if (dataInicio && dataFim && dataFim < dataInicio) {
      setFormError('A data de término deve ser igual ou posterior à data de início.')
      return
    }
    setSaving(true)
    try {
      await api.agenda.bloqueios.create({
        medicoId,
        dataInicio,
        dataFim: dataFim || dataInicio,
        turno: String(form.get('turno') ?? 'dia'),
        motivo: String(form.get('motivo') ?? '').trim() || null,
      })
      setModalOpen(false)
      await reload()
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function confirmarRemocao() {
    if (!removing) return
    setRemoveError(null)
    setRemovingBusy(true)
    try {
      await api.agenda.bloqueios.remove(removing.id)
      setRemoving(null)
      await reload()
    } catch (cause) {
      setRemoveError(cause instanceof Error ? cause.message : 'Não foi possível remover o bloqueio.')
    } finally {
      setRemovingBusy(false)
    }
  }

  return (
    <section>
      <PageHeader
        title="Bloqueios da agenda"
        description="Períodos em que um médico não atende. Novos agendamentos e cirurgias para esse médico são recusados nas datas do bloqueio."
        actions={
          canWrite ? (
            <Button
              className="h-9 px-4"
              onClick={() => {
                setFormError(null)
                setModalOpen(true)
              }}
            >
              <Plus aria-hidden="true" />
              Novo bloqueio
            </Button>
          ) : undefined
        }
      />
      <Card className="gap-0 py-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <p className="text-sm text-muted-foreground">
            {items.length} bloqueio(s) {mostrarEncerrados ? 'no total' : 'vigentes ou futuros'}
          </p>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={mostrarEncerrados}
              onChange={(event) => setMostrarEncerrados(event.target.checked)}
            />
            Mostrar bloqueios encerrados
          </label>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {['Médico', 'Período', 'Turno', 'Motivo', 'Status', 'Ações'].map((c) => (
                  <th
                    key={c}
                    scope="col"
                    className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bloqueios.isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Carregando…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      icon={Ban}
                      title="Nenhum bloqueio"
                      description="Ex.: férias do Dr. Francisco de 23/12 a 03/01, atividade acadêmica, congressos."
                      className="py-10"
                    />
                  </td>
                </tr>
              ) : (
                items.map((b) => {
                  const status = statusBloqueio(b)
                  const inicio = b.dataInicioLabel ? fmtDateBR(b.dataInicioLabel) : fmtDateBR(b.dataInicio ?? b.data)
                  const fim = b.dataFimLabel ? fmtDateBR(b.dataFimLabel) : fmtDateBR(b.dataFim ?? b.data)
                  return (
                    <tr key={b.id} className="border-t">
                      <td className="whitespace-nowrap px-4 py-3 font-medium">
                        {b.medicoNome ?? (b.medicoId ? '—' : 'Todos os médicos')}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {inicio === fim ? inicio : `${inicio} a ${fim}`}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant="secondary">{TURNO_LABEL[b.turno] ?? b.turno}</Badge>
                      </td>
                      <td className="px-4 py-3">{b.motivo ?? '—'}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <Badge variant={status === 'vigente' ? 'success' : status === 'agendado' ? 'secondary' : 'muted'}>
                          {status === 'vigente' ? 'Vigente' : status === 'agendado' ? 'Agendado' : 'Encerrado'}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {type === 'admin' ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setRemoveError(null)
                              setRemoving(b)
                            }}
                          >
                            Remover
                          </Button>
                        ) : null}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onOpenChange={(open) => {
          setModalOpen(open)
          if (!open) setFormError(null)
        }}
        title="Novo bloqueio"
      >
        <form onSubmit={(e) => void onCreate(e)} className="flex flex-col gap-4">
          {formError ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p> : null}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-medico">
              Médico <span className="text-destructive">*</span>
            </Label>
            <select
              id="b-medico"
              name="medicoId"
              required
              defaultValue=""
              className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
            >
              <option value="" disabled>
                Selecione o médico…
              </option>
              {(medicos.data ?? []).map((m: Medico) => (
                <option key={m.id} value={m.id}>
                  {m.nome} · {m.especialidade}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">O bloqueio vale somente para o médico selecionado.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="b-inicio">
                Data início <span className="text-destructive">*</span>
              </Label>
              <Input id="b-inicio" name="dataInicio" type="date" required className="h-10 bg-card" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="b-fim">
                Data término <span className="text-destructive">*</span>
              </Label>
              <Input id="b-fim" name="dataFim" type="date" required className="h-10 bg-card" />
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-turno">Turno</Label>
            <select
              id="b-turno"
              name="turno"
              className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
              defaultValue="dia"
            >
              <option value="dia">Dia todo</option>
              <option value="manha">Manhã</option>
              <option value="tarde">Tarde</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="b-motivo">Motivo</Label>
            <Input id="b-motivo" name="motivo" placeholder="Ex.: férias, atividade acadêmica" className="h-10 bg-card" />
          </div>
          <Button type="submit" className="h-11 w-full text-sm" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {saving ? 'Salvando…' : 'Bloquear período'}
          </Button>
        </form>
      </Modal>

      <Modal
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoving(null)
            setRemoveError(null)
          }
        }}
        title="Remover bloqueio"
      >
        {removing ? (
          <div className="flex flex-col gap-4">
            {removeError ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{removeError}</p> : null}
            <p className="text-sm text-muted-foreground">
              Remover o bloqueio de <strong className="text-foreground">{removing.medicoNome ?? 'todos os médicos'}</strong> no
              período de <strong className="text-foreground">{fmtDateBR(removing.dataInicioLabel ?? removing.dataInicio ?? removing.data)}</strong>
              {removing.dataFimLabel && removing.dataFimLabel !== removing.dataInicioLabel
                ? ` a ${fmtDateBR(removing.dataFimLabel)}`
                : ''}
              ? A agenda desse médico volta a aceitar agendamentos no período.
            </p>
            <div className="flex gap-2">
              <Button variant="outline" className="h-10 flex-1" disabled={removingBusy} onClick={() => setRemoving(null)}>
                Cancelar
              </Button>
              <Button variant="destructive" className="h-10 flex-1" disabled={removingBusy} onClick={() => void confirmarRemocao()}>
                {removingBusy && <Loader2 className="animate-spin" aria-hidden="true" />}
                {removingBusy ? 'Removendo…' : 'Remover bloqueio'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  )
}
