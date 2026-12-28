import { useMemo, useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Inbox, Loader2, Plus, Search } from 'lucide-react'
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
import { fmtMoney } from '@/lib/reports'
import type { Cirurgia, Lancamento, Medico, Paciente } from '@/lib/types'
import { useAuth } from '@/stores/auth'

function normalizar(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function fmtDate(value: string | null): string {
  if (!value) return '—'
  const raw = value.slice(0, 10)
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw)
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR')
}

export function FinanceiroPage() {
  const queryClient = useQueryClient()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'

  const [search, setSearch] = useState('')
  const [tipo, setTipo] = useState('')
  const [status, setStatus] = useState('')
  const [medicoId, setMedicoId] = useState('')
  const [pacienteId, setPacienteId] = useState('')
  const [modal, setModal] = useState<{ open: boolean; lancamento: Lancamento | null }>({ open: false, lancamento: null })
  const [actingId, setActingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const medicos = useQuery({ queryKey: ['medicos', 'todos'], queryFn: () => api.medicos.list() })
  const pacientes = useQuery({ queryKey: ['pacientes', 'todos'], queryFn: () => api.pacientes.list() })
  const cirurgias = useQuery({ queryKey: ['cirurgias', 'solicitacoes'], queryFn: () => api.cirurgias.solicitacoes() })
  const lista = useQuery({
    queryKey: ['financeiro', 'lista', tipo, status, medicoId, pacienteId],
    queryFn: () =>
      api.financeiro.list({
        tipo: tipo || undefined,
        status: status || undefined,
        medicoId: medicoId || undefined,
        pacienteId: pacienteId || undefined,
      }),
  })
  const resumo = useQuery({ queryKey: ['financeiro', 'resumo'], queryFn: () => api.financeiro.resumo() })

  const todos = lista.data ?? []
  const items = useMemo(() => {
    const termo = normalizar(search)
    if (!termo) return todos
    return todos.filter((l) =>
      normalizar([l.descricao, l.categoria, l.pacienteNome, l.medicoNome, l.procedimento].join(' ')).includes(termo),
    )
  }, [todos, search])
  const filtrando = Boolean(search || tipo || status || medicoId || pacienteId)

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: ['financeiro'] })
  }

  async function marcarPago(lancamento: Lancamento) {
    setActionError(null)
    setActingId(lancamento.id)
    try {
      await api.financeiro.setStatus(lancamento.id, lancamento.status === 'pago' ? 'pendente' : 'pago')
      await reload()
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Não foi possível atualizar o lançamento.')
    } finally {
      setActingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Financeiro"
        description="Honorários, repasses e controle financeiro dos procedimentos."
        actions={
          canWrite ? (
            <Button className="h-9 px-4" onClick={() => setModal({ open: true, lancamento: null })}>
              <Plus aria-hidden="true" />
              Novo lançamento
            </Button>
          ) : undefined
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['Receitas pagas', resumo.data?.receitasPagas ?? 0],
          ['Despesas pagas', resumo.data?.despesasPagas ?? 0],
          ['Saldo', resumo.data?.saldo ?? 0],
          ['Pendente', resumo.data?.pendente ?? 0],
        ].map(([label, valor]) => (
          <div key={String(label)} className="rounded-xl border bg-card p-4 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="mt-1 font-heading text-xl font-semibold text-primary">{fmtMoney(Number(valor))}</p>
          </div>
        ))}
      </div>

      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
          <div className="relative md:w-72">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Buscar lançamentos"
              placeholder="Buscar por descrição, paciente, médico…"
              className="h-9 bg-background pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            <select
              aria-label="Filtrar por tipo"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={tipo}
              onChange={(event) => setTipo(event.target.value)}
            >
              <option value="">Todos os tipos</option>
              <option value="receita">Receita</option>
              <option value="despesa">Despesa</option>
            </select>
            <select
              aria-label="Filtrar por status"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">Todos os status</option>
              <option value="pago">Pago</option>
              <option value="pendente">Pendente</option>
            </select>
            <select
              aria-label="Filtrar por médico"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={medicoId}
              onChange={(event) => setMedicoId(event.target.value)}
            >
              <option value="">Todos os médicos</option>
              {(medicos.data ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por paciente"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={pacienteId}
              onChange={(event) => setPacienteId(event.target.value)}
            >
              <option value="">Todos os pacientes</option>
              {(pacientes.data ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                </option>
              ))}
            </select>
            {filtrando ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setTipo('')
                  setStatus('')
                  setMedicoId('')
                  setPacienteId('')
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
                {['Data', 'Descrição', 'Paciente', 'Médico', 'Tipo', 'Valor', 'Status', 'Categoria', 'Ações'].map((column) => (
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
                  <td colSpan={9} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Carregando…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    <EmptyState
                      icon={Inbox}
                      title={filtrando ? 'Nenhum lançamento encontrado com os filtros atuais' : 'Nenhum lançamento financeiro'}
                      description={
                        filtrando
                          ? 'Ajuste a busca ou os filtros.'
                          : 'Honorários, repasses e pagamentos registrados aparecerão aqui.'
                      }
                      className="py-16"
                    />
                  </td>
                </tr>
              ) : (
                items.map((l) => (
                  <tr key={l.id} className="border-t">
                    <td className="whitespace-nowrap px-4 py-3">{fmtDate(l.data)}</td>
                    <td className="px-4 py-3 font-medium">
                      {l.descricao}
                      {l.procedimento && !filtrando ? (
                        <p className="text-xs text-muted-foreground">{l.procedimento}</p>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{l.pacienteNome ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{l.medicoNome ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={l.tipo === 'receita' ? 'success' : 'destructive'}>
                        {l.tipo === 'receita' ? 'Receita' : 'Despesa'}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium">{fmtMoney(l.valor)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={l.status === 'pago' ? 'success' : 'muted'}>{l.status}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{l.categoria ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="flex items-center gap-1">
                        {canWrite ? (
                          <Button size="sm" variant="secondary" onClick={() => setModal({ open: true, lancamento: l })}>
                            Editar
                          </Button>
                        ) : null}
                        {canWrite ? (
                          <Button size="sm" variant="ghost" disabled={actingId === l.id} onClick={() => void marcarPago(l)}>
                            {l.status === 'pago' ? 'Reabrir' : 'Marcar pago'}
                          </Button>
                        ) : null}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
          <span>{items.length} registro(s)</span>
          <span>Dados carregados da API</span>
        </div>
      </Card>

      <Modal
        open={modal.open}
        onOpenChange={(open) => setModal((atual) => ({ open, lancamento: open ? atual.lancamento : null }))}
        title={modal.lancamento ? 'Editar lançamento' : 'Novo lançamento'}
        size="lg"
      >
        <LancamentoForm
          key={modal.lancamento?.id ?? 'novo'}
          lancamento={modal.lancamento}
          medicos={medicos.data ?? []}
          pacientes={pacientes.data ?? []}
          cirurgias={cirurgias.data ?? []}
          canWrite={canWrite}
          onCancel={() => setModal({ open: false, lancamento: null })}
          onSaved={async () => {
            setModal({ open: false, lancamento: null })
            await reload()
          }}
          onDeleted={async () => {
            setModal({ open: false, lancamento: null })
            await reload()
          }}
        />
      </Modal>
    </>
  )
}

function LancamentoForm({
  lancamento,
  medicos,
  pacientes,
  cirurgias,
  canWrite,
  onCancel,
  onSaved,
  onDeleted,
}: {
  lancamento: Lancamento | null
  medicos: Medico[]
  pacientes: Paciente[]
  cirurgias: Array<Cirurgia & { pacienteNome?: string; medicoNome?: string }>
  canWrite: boolean
  onCancel: () => void
  onSaved: () => Promise<void>
  onDeleted: () => Promise<void>
}) {
  const [descricao, setDescricao] = useState(lancamento?.descricao ?? '')
  const [tipo, setTipo] = useState<string>(lancamento?.tipo ?? 'receita')
  const [valor, setValor] = useState(lancamento ? String(lancamento.valor).replace('.', ',') : '')
  const [data, setData] = useState(lancamento?.data ? lancamento.data.slice(0, 10) : new Date().toISOString().slice(0, 10))
  const [categoria, setCategoria] = useState(lancamento?.categoria ?? '')
  const [status, setStatus] = useState<string>(lancamento?.status ?? 'pendente')
  const [pacienteId, setPacienteId] = useState(lancamento?.pacienteId ?? '')
  const [medicoId, setMedicoId] = useState(lancamento?.medicoId ?? '')
  const [cirurgiaId, setCirurgiaId] = useState(lancamento?.cirurgiaId ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const cirurgiasDisponiveis = useMemo(
    () =>
      cirurgias.filter(
        (c) => (!pacienteId || c.pacienteId === pacienteId) && (!medicoId || c.medicoId === medicoId),
      ),
    [cirurgias, pacienteId, medicoId],
  )

  function trocarPaciente(id: string) {
    setPacienteId(id)
    setCirurgiaId((atual) => {
      const cirurgia = cirurgias.find((c) => c.id === atual)
      if (!cirurgia) return ''
      if (id && cirurgia.pacienteId !== id) return ''
      return atual
    })
  }

  function trocarMedico(id: string) {
    setMedicoId(id)
    setCirurgiaId((atual) => {
      const cirurgia = cirurgias.find((c) => c.id === atual)
      if (!cirurgia) return ''
      if (id && cirurgia.medicoId !== id) return ''
      return atual
    })
  }

  function trocarCirurgia(id: string) {
    setCirurgiaId(id)
    const cirurgia = cirurgias.find((c) => c.id === id)
    if (cirurgia) {
      setPacienteId(cirurgia.pacienteId)
      setMedicoId(cirurgia.medicoId)
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const valorNumerico = Number(valor.replace(/\./g, '').replace(',', '.'))
    if (!Number.isFinite(valorNumerico) || valorNumerico <= 0) {
      setError('Informe um valor maior que zero.')
      return
    }
    if (descricao.trim().length < 2) {
      setError('Informe a descrição.')
      return
    }
    if (!data) {
      setError('Informe a data.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        tipo,
        valor: valorNumerico,
        descricao: descricao.trim(),
        categoria: categoria.trim() || null,
        data,
        status,
        pacienteId: pacienteId || null,
        medicoId: medicoId || null,
        cirurgiaId: cirurgiaId || null,
      }
      if (lancamento) {
        await api.financeiro.update(lancamento.id, payload)
      } else {
        await api.financeiro.create(payload)
      }
      await onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        {error ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fin-descricao">
            Descrição <span className="text-destructive">*</span>
          </Label>
          <Input
            id="fin-descricao"
            value={descricao}
            onChange={(event) => setDescricao(event.target.value)}
            placeholder="Ex.: Honorário cirurgia"
            className="h-10 bg-card"
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-tipo">Tipo</Label>
            <select
              id="fin-tipo"
              value={tipo}
              onChange={(event) => setTipo(event.target.value)}
              className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
            >
              <option value="receita">Receita</option>
              <option value="despesa">Despesa</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-valor">
              Valor (R$) <span className="text-destructive">*</span>
            </Label>
            <Input
              id="fin-valor"
              value={valor}
              onChange={(event) => setValor(event.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              className="h-10 bg-card"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-data">
              Data <span className="text-destructive">*</span>
            </Label>
            <Input id="fin-data" type="date" value={data} onChange={(event) => setData(event.target.value)} className="h-10 bg-card" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-status">Status</Label>
            <select
              id="fin-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
            >
              <option value="pendente">Pendente</option>
              <option value="pago">Pago</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-categoria">Categoria</Label>
            <Input
              id="fin-categoria"
              value={categoria}
              onChange={(event) => setCategoria(event.target.value)}
              placeholder="Ex.: Honorários"
              className="h-10 bg-card"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-paciente">Paciente</Label>
            <select
              id="fin-paciente"
              value={pacienteId}
              onChange={(event) => trocarPaciente(event.target.value)}
              className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
            >
              <option value="">Sem paciente vinculado</option>
              {pacientes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome}
                  {p.convenio ? ` · ${p.convenio}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-medico">Médico</Label>
            <select
              id="fin-medico"
              value={medicoId}
              onChange={(event) => trocarMedico(event.target.value)}
              className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
            >
              <option value="">Sem médico vinculado</option>
              {medicos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fin-cirurgia">Cirurgia</Label>
            <select
              id="fin-cirurgia"
              value={cirurgiaId}
              onChange={(event) => trocarCirurgia(event.target.value)}
              className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
            >
              <option value="">Sem cirurgia vinculada</option>
              {cirurgiasDisponiveis.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.procedimento}
                  {c.pacienteNome ? ` · ${c.pacienteNome}` : ''}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground">
              Ao escolher a cirurgia, paciente e médico são preenchidos automaticamente.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="outline" className="h-11 flex-1 text-sm" onClick={onCancel} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" className="h-11 flex-1 text-sm" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {saving ? 'Salvando…' : lancamento ? 'Salvar alterações' : 'Salvar'}
          </Button>
        </div>
      </form>
      {lancamento && canWrite ? (
        <DangerZone
          description="Remove permanentemente este lançamento financeiro. A cirurgia, o paciente e o médico vinculados não são excluídos."
          buttonLabel="Excluir lançamento"
          onDelete={async () => {
            await api.financeiro.remove(lancamento.id)
            await onDeleted()
          }}
        />
      ) : null}
    </div>
  )
}
