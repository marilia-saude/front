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
import type { OpmeItem, SolicitacaoItem } from '@/lib/types'
import { useAuth } from '@/stores/auth'

function normalizar(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function statusVariant(status: OpmeItem['status']): 'success' | 'secondary' | 'muted' {
  return status === 'entregue' ? 'success' : status === 'aprovado' ? 'secondary' : 'muted'
}

export function OpmePage() {
  const queryClient = useQueryClient()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [detail, setDetail] = useState<OpmeItem | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [actingId, setActingId] = useState<string | null>(null)

  const lista = useQuery({ queryKey: ['opme'], queryFn: () => api.opme.list() })
  const cirurgias = useQuery({ queryKey: ['cirurgias', 'solicitacoes'], queryFn: () => api.cirurgias.solicitacoes() })

  const todos = lista.data ?? []
  const items = useMemo(() => {
    const termo = normalizar(search)
    return todos.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false
      if (!termo) return true
      return normalizar([o.item, o.fornecedor, o.pacienteNome, o.procedimento].join(' ')).includes(termo)
    })
  }, [todos, search, statusFilter])
  const filtrando = Boolean(search || statusFilter)

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: ['opme'] })
  }

  async function avancar(item: OpmeItem) {
    setActionError(null)
    setActingId(item.id)
    const next = item.status === 'solicitado' ? 'aprovado' : 'entregue'
    try {
      await api.opme.setStatus(item.id, next)
      await reload()
      setDetail((atual) => (atual && atual.id === item.id ? { ...atual, status: next } : atual))
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Não foi possível atualizar o item.')
    } finally {
      setActingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title="OPME"
        description="Órteses, próteses e materiais especiais vinculados aos procedimentos."
        actions={
          canWrite ? (
            <Button className="h-9 px-4" onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />
              Novo pedido de OPME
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
              aria-label="Buscar por material, fornecedor ou paciente"
              placeholder="Buscar por material, fornecedor ou paciente"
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
              <option value="solicitado">Solicitado</option>
              <option value="aprovado">Aprovado</option>
              <option value="entregue">Entregue</option>
            </select>
            {filtrando ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setStatusFilter('')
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
                {['Material', 'Paciente', 'Procedimento', 'Fornecedor', 'Quantidade', 'Status', 'Ações'].map((column) => (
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
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Carregando…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <EmptyState
                      icon={Inbox}
                      title={filtrando ? 'Nenhum pedido de OPME encontrado com os filtros atuais' : 'Nenhum pedido de OPME'}
                      description={
                        filtrando
                          ? 'Ajuste a busca ou os filtros.'
                          : 'Os materiais especiais solicitados para cirurgias aparecerão aqui.'
                      }
                      className="py-16"
                    />
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr key={item.id} className="border-t">
                    <td className="px-4 py-3 font-medium">{item.item}</td>
                    <td className="whitespace-nowrap px-4 py-3">{item.pacienteNome ?? '—'}</td>
                    <td className="px-4 py-3">{item.procedimento ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{item.fornecedor ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{item.quantidade}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={statusVariant(item.status)}>{item.status}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="flex items-center gap-1">
                        {item.status !== 'entregue' && canWrite ? (
                          <Button size="sm" variant="secondary" disabled={actingId === item.id} onClick={() => void avancar(item)}>
                            {item.status === 'solicitado' ? 'Aprovar' : 'Marcar entregue'}
                          </Button>
                        ) : null}
                        <Button size="sm" variant="ghost" onClick={() => setDetail(item)}>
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

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Novo pedido de OPME" size="lg">
        <NovoOpmeForm
          cirurgias={cirurgias.data ?? []}
          onCancel={() => setCreateOpen(false)}
          onCreated={async () => {
            setCreateOpen(false)
            await reload()
          }}
        />
      </Modal>

      <Modal
        open={detail !== null}
        onOpenChange={(open) => {
          if (!open) setDetail(null)
        }}
        title="Detalhes do item OPME"
        size="lg"
      >
        {detail ? (
          <div className="flex flex-col gap-5">
            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                ['Material', detail.item],
                ['Paciente', detail.pacienteNome ?? '—'],
                ['Procedimento', detail.procedimento ?? '—'],
                ['Fornecedor', detail.fornecedor ?? '—'],
                ['Quantidade', String(detail.quantidade)],
                ['Status', detail.status],
              ].map(([label, valor]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</dt>
                  <dd className="mt-0.5 text-sm">{valor}</dd>
                </div>
              ))}
            </dl>
            {detail.status !== 'entregue' && canWrite ? (
              <Button size="sm" variant="secondary" className="self-start" disabled={actingId === detail.id} onClick={() => void avancar(detail)}>
                {detail.status === 'solicitado' ? 'Aprovar' : 'Marcar entregue'}
              </Button>
            ) : null}
            {type === 'admin' ? (
              <DangerZone
                description="Remove o item de OPME vinculado à cirurgia. A cirurgia não é excluída. A exclusão é permanente."
                buttonLabel="Excluir item OPME"
                onDelete={async () => {
                  await api.opme.remove(detail.id)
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

function NovoOpmeForm({
  cirurgias,
  onCancel,
  onCreated,
}: {
  cirurgias: SolicitacaoItem[]
  onCancel: () => void
  onCreated: () => Promise<void>
}) {
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const form = new FormData(event.currentTarget)
      await api.opme.create({
        cirurgiaId: String(form.get('cirurgiaId') ?? ''),
        item: String(form.get('item') ?? '').trim(),
        fornecedor: String(form.get('fornecedor') ?? '').trim() || null,
        quantidade: Number(form.get('quantidade')) || 1,
      })
      await onCreated()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
      {error ? <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p> : null}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="opme-cirurgia">
          Cirurgia <span className="text-destructive">*</span>
        </Label>
        <select
          id="opme-cirurgia"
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
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="opme-item">
          Material <span className="text-destructive">*</span>
        </Label>
        <Input id="opme-item" name="item" required placeholder="Ex.: Prótese de quadril" className="h-10 bg-card" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="opme-fornecedor">Fornecedor</Label>
          <Input id="opme-fornecedor" name="fornecedor" placeholder="Nome do fornecedor" className="h-10 bg-card" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="opme-qtd">Quantidade</Label>
          <Input id="opme-qtd" name="quantidade" type="number" min={1} step={1} defaultValue={1} className="h-10 bg-card" />
        </div>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-11 flex-1 text-sm" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" className="h-11 flex-1 text-sm" disabled={saving}>
          {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
          {saving ? 'Salvando…' : 'Salvar pedido'}
        </Button>
      </div>
    </form>
  )
}
