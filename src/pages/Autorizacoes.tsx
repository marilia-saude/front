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
import type { Autorizacao, SolicitacaoItem } from '@/lib/types'
import { useAuth } from '@/stores/auth'

function normalizar(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function fmtDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('pt-BR')
}

function statusVariant(status: Autorizacao['status']): 'success' | 'destructive' | 'muted' {
  return status === 'aprovada' ? 'success' : status === 'negada' ? 'destructive' : 'muted'
}

export function AutorizacoesPage() {
  const queryClient = useQueryClient()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [convenioFilter, setConvenioFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [detail, setDetail] = useState<Autorizacao | null>(null)
  const [actingId, setActingId] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const lista = useQuery({ queryKey: ['autorizacoes'], queryFn: () => api.autorizacoes.list() })
  const cirurgias = useQuery({ queryKey: ['cirurgias', 'solicitacoes'], queryFn: () => api.cirurgias.solicitacoes() })

  const todos = lista.data ?? []
  const convenios = useMemo(
    () => [...new Set(todos.map((a) => a.convenio).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [todos],
  )
  const items = useMemo(() => {
    const termo = normalizar(search)
    return todos.filter((a) => {
      if (statusFilter && a.status !== statusFilter) return false
      if (convenioFilter && a.convenio !== convenioFilter) return false
      if (!termo) return true
      return normalizar([a.pacienteNome, a.procedimento, a.medicoNome, a.convenio, a.guia].join(' ')).includes(termo)
    })
  }, [todos, search, statusFilter, convenioFilter])
  const filtrando = Boolean(search || statusFilter || convenioFilter)

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: ['autorizacoes'] })
  }

  async function mudarStatus(id: string, status: 'aprovada' | 'negada' | 'pendente') {
    setActionError(null)
    setActingId(id)
    try {
      await api.autorizacoes.setStatus(id, status)
      await reload()
      setDetail((atual) => (atual && atual.id === id ? { ...atual, status } : atual))
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Não foi possível atualizar a autorização.')
    } finally {
      setActingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Autorizações"
        description="Solicitações de autorização e retornos dos convênios."
        actions={
          canWrite ? (
            <Button className="h-9 px-4" onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />
              Nova solicitação
            </Button>
          ) : undefined
        }
      />

      <Card className="gap-0 py-0">
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
          <div className="relative md:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Buscar por paciente, guia ou convênio"
              placeholder="Buscar por paciente, guia ou convênio"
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
              <option value="pendente">Pendente</option>
              <option value="aprovada">Aprovada</option>
              <option value="negada">Negada</option>
            </select>
            <select
              aria-label="Filtrar por convênio"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={convenioFilter}
              onChange={(event) => setConvenioFilter(event.target.value)}
            >
              <option value="">Todos os convênios</option>
              {convenios.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {filtrando ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setStatusFilter('')
                  setConvenioFilter('')
                }}
              >
                Limpar filtros
              </Button>
            ) : null}
          </div>
        </div>

        {actionError ? (
          <p className="border-b bg-destructive/10 px-4 py-2 text-sm text-destructive">{actionError}</p>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {['Paciente', 'Procedimento', 'Médico', 'Convênio', 'Guia', 'Validade', 'Status', 'Ações'].map((column) => (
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
                      icon={Inbox}
                      title={filtrando ? 'Nenhuma autorização encontrada com os filtros atuais' : 'Nenhuma autorização registrada'}
                      description={
                        filtrando
                          ? 'Ajuste a busca ou os filtros.'
                          : 'As solicitações enviadas aos convênios serão acompanhadas aqui.'
                      }
                      className="py-16"
                    />
                  </td>
                </tr>
              ) : (
                items.map((aut) => (
                  <tr key={aut.id} className="border-t">
                    <td className="px-4 py-3 font-medium">{aut.pacienteNome ?? '—'}</td>
                    <td className="px-4 py-3">{aut.procedimento ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{aut.medicoNome ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{aut.convenio}</td>
                    <td className="whitespace-nowrap px-4 py-3">{aut.guia ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{fmtDate(aut.validade)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={statusVariant(aut.status)}>{aut.status}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="flex items-center gap-1">
                        {aut.status === 'pendente' && canWrite ? (
                          <>
                            <Button size="sm" variant="secondary" disabled={actingId === aut.id} onClick={() => void mudarStatus(aut.id, 'aprovada')}>
                              Aprovar
                            </Button>
                            <Button size="sm" variant="ghost" disabled={actingId === aut.id} onClick={() => void mudarStatus(aut.id, 'negada')}>
                              Negar
                            </Button>
                          </>
                        ) : null}
                        <Button size="sm" variant="ghost" onClick={() => setDetail(aut)}>
                          Detalhes
                        </Button>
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

      <NovaAutorizacaoModal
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
        title="Detalhes da autorização"
        size="lg"
      >
        {detail ? (
          <div className="flex flex-col gap-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ['Paciente', detail.pacienteNome ?? '—'],
                ['Procedimento', detail.procedimento ?? '—'],
                ['Médico', detail.medicoNome ?? '—'],
                ['Convênio', detail.convenio],
                ['Guia', detail.guia ?? '—'],
                ['Validade', fmtDate(detail.validade)],
                ['Status', detail.status],
                ['Observações', detail.observacoes ?? '—'],
              ].map(([label, valor]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-sm">{valor}</dd>
                </div>
              ))}
            </dl>
            {detail.status === 'pendente' && canWrite ? (
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={actingId === detail.id} onClick={() => void mudarStatus(detail.id, 'aprovada')}>
                  Aprovar
                </Button>
                <Button size="sm" variant="ghost" disabled={actingId === detail.id} onClick={() => void mudarStatus(detail.id, 'negada')}>
                  Negar
                </Button>
                <Button size="sm" variant="outline" disabled={actingId === detail.id} onClick={() => void mudarStatus(detail.id, 'pendente')}>
                  Reabrir (pendente)
                </Button>
              </div>
            ) : null}
            {type === 'admin' ? (
              <DangerZone
                description="Remove a autorização vinculada à cirurgia. A cirurgia não é excluída. A exclusão é permanente."
                buttonLabel="Excluir autorização"
                onDelete={async () => {
                  await api.autorizacoes.remove(detail.id)
                  setDetail(null)
                  await reload()
                }}
              />
            ) : null}
          </div>
        ) : null}
      </Modal>
    </>
  )
}

function NovaAutorizacaoModal({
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
  const [cirurgiaId, setCirurgiaId] = useState('')
  const [convenio, setConvenio] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  function reset() {
    setCirurgiaId('')
    setConvenio('')
    setError(null)
  }

  function close() {
    reset()
    onOpenChange(false)
  }

  function selecionarCirurgia(id: string) {
    setCirurgiaId(id)
    const escolhida = cirurgias.find((c) => c.id === id)
    if (escolhida) {
      setConvenio(escolhida.convenio ?? '')
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!cirurgiaId) {
      setError('Selecione a cirurgia.')
      return
    }
    if (!convenio.trim()) {
      setError('Informe o convênio.')
      return
    }
    setSaving(true)
    try {
      const form = new FormData(event.currentTarget)
      await api.autorizacoes.create({
        cirurgiaId,
        convenio: convenio.trim(),
        guia: String(form.get('guia') ?? '').trim() || null,
        validade: String(form.get('validade') ?? '').trim() || null,
        observacoes: String(form.get('observacoes') ?? '').trim() || null,
      })
      await onCreated()
      close()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onOpenChange={(abrir) => (abrir ? onOpenChange(true) : close())} title="Nova solicitação de autorização" size="lg">
      <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        {error ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="aut-cirurgia">
            Cirurgia <span className="text-destructive">*</span>
          </Label>
          <select
            id="aut-cirurgia"
            value={cirurgiaId}
            onChange={(event) => selecionarCirurgia(event.target.value)}
            className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none"
            required
          >
            <option value="">Selecione a paciente / procedimento…</option>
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
            <Label htmlFor="aut-convenio">
              Convênio <span className="text-destructive">*</span>
            </Label>
            <Input
              id="aut-convenio"
              value={convenio}
              onChange={(event) => setConvenio(event.target.value)}
              placeholder="Nome do convênio"
              className="h-10 bg-card"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="aut-guia">Guia</Label>
            <Input id="aut-guia" name="guia" placeholder="Número da guia" className="h-10 bg-card" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="aut-validade">Validade</Label>
            <Input id="aut-validade" name="validade" type="date" className="h-10 bg-card" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="aut-obs">Observações</Label>
            <Input id="aut-obs" name="observacoes" placeholder="Ex.: senha, pendência de documento" className="h-10 bg-card" />
          </div>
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
