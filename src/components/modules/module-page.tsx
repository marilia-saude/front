import { useState, type FormEvent, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Inbox, Loader2, Plus, Search } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { api } from '@/lib/api'
import type { Autorizacao, Cirurgia, Lancamento } from '@/lib/types'
import { modules, type ModuleKey } from '@/lib/modules'
import { useAuth } from '@/stores/auth'

// ---------------------------------------------------------------------------
// Adaptadores por módulo: busca, linhas da tabela e formulário de criação.
// Toda regra de negócio (validação, transição de etapa, vínculos) mora na API;
// aqui há apenas apresentação + chamada.
// ---------------------------------------------------------------------------

type FieldDef = {
  name: string
  label: string
  type?: 'text' | 'date' | 'number' | 'select' | 'datetime-local'
  required?: boolean
  options?: { value: string; label: string }[]
  placeholder?: string
}

type Adapter = {
  queryKey: string[]
  fetch: (search: string) => Promise<unknown[]>
  rows: (item: never) => ReactNode[]
  fields: FieldDef[]
  create: (values: Record<string, string>) => Promise<unknown>
  remove: (id: string) => Promise<unknown>
  actions?: (item: never, reload: () => void) => ReactNode
}

function fmtDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('pt-BR')
}

function fmtMoney(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

const ETAPAS = ['solicitacao', 'autorizacao', 'opme', 'agendada', 'realizada', 'faturamento'] as const

const adapters: Record<ModuleKey, Adapter> = {
  medicos: {
    queryKey: ['medicos'],
    fetch: (search) => api.medicos.list(search || undefined),
    rows: (m) => {
      const medico = m as unknown as import('@/lib/types').Medico
      return [
        medico.nome,
        `CRM ${medico.crm}/${medico.uf}`,
        medico.especialidade,
        medico.telefone ?? medico.email ?? '—',
        <Badge key="s" variant={medico.ativo ? 'success' : 'muted'}>
          {medico.ativo ? 'Ativo' : 'Inativo'}
        </Badge>,
      ]
    },
    fields: [
      { name: 'nome', label: 'Nome', required: true, placeholder: 'Dr(a). Nome completo' },
      { name: 'crm', label: 'CRM', required: true, placeholder: '123456' },
      { name: 'uf', label: 'UF', required: true, placeholder: 'SP' },
      { name: 'especialidade', label: 'Especialidade', required: true, placeholder: 'Clínica Geral' },
      { name: 'telefone', label: 'Telefone', placeholder: '(11) 99999-9999' },
      { name: 'email', label: 'E-mail', placeholder: 'medico@email.com' },
    ],
    create: (v) => api.medicos.create({ nome: v['nome'] ?? '', crm: v['crm'] ?? '', uf: (v['uf'] ?? '').toUpperCase(), especialidade: v['especialidade'] ?? '', telefone: v['telefone'] || null, email: v['email'] || null }),
    remove: (id) => api.medicos.remove(id),
  },
  pacientes: {
    queryKey: ['pacientes'],
    fetch: (search) => api.pacientes.list(search || undefined),
    rows: (p) => {
      const paciente = p as unknown as import('@/lib/types').Paciente
      return [
        paciente.nome,
        paciente.cpf ?? '—',
        paciente.convenio ?? '—',
        fmtDate(paciente.dataNascimento),
        paciente.telefone ?? '—',
      ]
    },
    fields: [
      { name: 'nome', label: 'Nome', required: true, placeholder: 'Nome completo' },
      { name: 'cpf', label: 'CPF', placeholder: '000.000.000-00' },
      { name: 'convenio', label: 'Convênio', placeholder: 'Nome do convênio' },
      { name: 'dataNascimento', label: 'Data de nascimento', type: 'date' },
      { name: 'telefone', label: 'Telefone', placeholder: '(11) 99999-9999' },
    ],
    create: (v) =>
      api.pacientes.create({
        nome: v['nome'] ?? '',
        cpf: v['cpf'] || null,
        convenio: v['convenio'] || null,
        dataNascimento: v['dataNascimento'] || null,
        telefone: v['telefone'] || null,
      }),
    remove: (id) => api.pacientes.remove(id),
  },
  cirurgias: {
    queryKey: ['cirurgias'],
    fetch: () => api.cirurgias.list(),
    rows: (c) => {
      const cirurgia = c as unknown as Cirurgia
      const etapaLabel = ETAPAS.includes(cirurgia.etapa as (typeof ETAPAS)[number])
        ? cirurgia.etapa[0]!.toUpperCase() + cirurgia.etapa.slice(1)
        : cirurgia.etapa
      return [
        cirurgia.procedimento,
        fmtDate(cirurgia.dataPrevista),
        cirurgia.hospital ?? '—',
        <Badge key="e" variant={cirurgia.status === 'cancelada' ? 'destructive' : 'success'}>
          {etapaLabel}
        </Badge>,
        cirurgia.id.slice(0, 8),
        cirurgia.status,
      ]
    },
    fields: [
      { name: 'procedimento', label: 'Procedimento', required: true, placeholder: 'Ex.: Colecistectomia' },
      { name: 'hospital', label: 'Hospital', placeholder: 'Nome do hospital' },
      { name: 'dataPrevista', label: 'Data prevista', type: 'date' },
      { name: 'pacienteId', label: 'ID do paciente', required: true, placeholder: 'Cole o id do paciente' },
      { name: 'medicoId', label: 'ID do médico', required: true, placeholder: 'Cole o id do médico' },
    ],
    create: (v) =>
      api.cirurgias.create({
        procedimento: v['procedimento'] ?? '',
        hospital: v['hospital'] || null,
        dataPrevista: v['dataPrevista'] || null,
        pacienteId: v['pacienteId'] ?? '',
        medicoId: v['medicoId'] ?? '',
      }),
    remove: (id) => api.cirurgias.remove(id),
    actions: (c, reload) => {
      const cirurgia = c as unknown as Cirurgia
      const index = ETAPAS.indexOf(cirurgia.etapa as (typeof ETAPAS)[number])
      const next = index >= 0 && index < ETAPAS.length - 1 ? ETAPAS[index + 1] : null
      if (!next || cirurgia.status !== 'ativa') return null
      return (
        <Button
          key="adv"
          size="sm"
          variant="secondary"
          onClick={async () => {
            await api.cirurgias.advance(cirurgia.id, next)
            reload()
          }}
        >
          Avançar
        </Button>
      )
    },
  },
  autorizacoes: {
    queryKey: ['autorizacoes'],
    fetch: () => api.autorizacoes.list(),
    rows: (a) => {
      const aut = a as unknown as Autorizacao
      return [
        aut.guia ?? '—',
        aut.convenio,
        fmtDate(aut.validade),
        <Badge
          key="s"
          variant={aut.status === 'aprovada' ? 'success' : aut.status === 'negada' ? 'destructive' : 'muted'}
        >
          {aut.status}
        </Badge>,
        aut.cirurgiaId.slice(0, 8),
        aut.status,
      ]
    },
    fields: [
      { name: 'cirurgiaId', label: 'ID da cirurgia', required: true, placeholder: 'Cole o id da cirurgia' },
      { name: 'convenio', label: 'Convênio', required: true, placeholder: 'Nome do convênio' },
      { name: 'guia', label: 'Guia', placeholder: 'Número da guia' },
    ],
    create: (v) =>
      api.autorizacoes.create({ cirurgiaId: v['cirurgiaId'] ?? '', convenio: v['convenio'] ?? '', guia: v['guia'] || null }),
    remove: (id) => api.autorizacoes.remove(id),
    actions: (a, reload) => {
      const aut = a as unknown as Autorizacao
      if (aut.status !== 'pendente') return null
      return (
        <span key="st" className="flex gap-1">
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              await api.autorizacoes.setStatus(aut.id, 'aprovada')
              reload()
            }}
          >
            Aprovar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              await api.autorizacoes.setStatus(aut.id, 'negada')
              reload()
            }}
          >
            Negar
          </Button>
        </span>
      )
    },
  },
  opme: {
    queryKey: ['opme'],
    fetch: () => api.opme.list(),
    rows: (o) => {
      const item = o as unknown as import('@/lib/types').OpmeItem
      return [
        item.item,
        item.cirurgiaId.slice(0, 8),
        item.fornecedor ?? '—',
        String(item.quantidade),
        <Badge key="s" variant={item.status === 'entregue' ? 'success' : 'muted'}>
          {item.status}
        </Badge>,
      ]
    },
    fields: [
      { name: 'cirurgiaId', label: 'ID da cirurgia', required: true, placeholder: 'Cole o id da cirurgia' },
      { name: 'item', label: 'Material', required: true, placeholder: 'Ex.: Prótese de quadril' },
      { name: 'fornecedor', label: 'Fornecedor', placeholder: 'Nome do fornecedor' },
      { name: 'quantidade', label: 'Quantidade', type: 'number' },
    ],
    create: (v) =>
      api.opme.create({
        cirurgiaId: v['cirurgiaId'] ?? '',
        item: v['item'] ?? '',
        fornecedor: v['fornecedor'] || null,
        quantidade: Number(v['quantidade']) || 1,
      }),
    remove: (id) => api.opme.remove(id),
  },
  agenda: {
    queryKey: ['agenda'],
    fetch: () => api.agenda.list(),
    rows: (a) => {
      const item = a as unknown as import('@/lib/types').Agendamento
      const date = new Date(item.data)
      return [
        Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR'),
        Number.isNaN(date.getTime())
          ? '—'
          : date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
        item.sala ?? '—',
        item.cirurgiaId.slice(0, 8),
        item.observacoes ?? '—',
        <Badge
          key="s"
          variant={item.status === 'realizado' ? 'success' : item.status === 'cancelado' ? 'destructive' : 'muted'}
        >
          {item.status}
        </Badge>,
      ]
    },
    fields: [
      { name: 'cirurgiaId', label: 'ID da cirurgia', required: true, placeholder: 'Cole o id da cirurgia' },
      { name: 'data', label: 'Data e hora', type: 'datetime-local', required: true },
      { name: 'sala', label: 'Local/Sala', placeholder: 'Ex.: Sala 3' },
      { name: 'observacoes', label: 'Observações', placeholder: 'Detalhes do compromisso' },
    ],
    create: (v) =>
      api.agenda.create({
        cirurgiaId: v['cirurgiaId'] ?? '',
        data: v['data'] ? new Date(v['data']).toISOString() : '',
        sala: v['sala'] || null,
        observacoes: v['observacoes'] || null,
      }),
    remove: (id) => api.agenda.remove(id),
  },
  relatorios: {
    queryKey: ['relatorios'],
    fetch: () => Promise.resolve([] as unknown[]),
    rows: () => [],
    fields: [],
    create: () => Promise.resolve(null),
    remove: () => Promise.resolve(null),
  },
  financeiro: {
    queryKey: ['financeiro'],
    fetch: () => api.financeiro.list(),
    rows: (l) => {
      const item = l as unknown as Lancamento
      return [
        fmtDate(item.data),
        item.descricao,
        item.tipo === 'receita' ? 'Receita' : 'Despesa',
        fmtMoney(item.valor),
        <Badge key="s" variant={item.status === 'pago' ? 'success' : 'muted'}>
          {item.status}
        </Badge>,
        item.categoria ?? '—',
      ]
    },
    fields: [
      { name: 'descricao', label: 'Descrição', required: true, placeholder: 'Ex.: Honorário cirurgia' },
      { name: 'tipo', label: 'Tipo', type: 'select', required: true, options: [{ value: 'receita', label: 'Receita' }, { value: 'despesa', label: 'Despesa' }] },
      { name: 'valor', label: 'Valor (R$)', type: 'number', required: true, placeholder: '0,00' },
      { name: 'data', label: 'Data', type: 'date', required: true },
      { name: 'categoria', label: 'Categoria', placeholder: 'Ex.: Honorários' },
    ],
    create: (v) =>
      api.financeiro.create({
        descricao: v['descricao'] ?? '',
        tipo: v['tipo'] ?? 'receita',
        valor: Number(String(v['valor']).replace(',', '.')) || 0,
        data: v['data'] ?? new Date().toISOString(),
        categoria: v['categoria'] || null,
      }),
    remove: (id) => api.financeiro.remove(id),
    actions: (l, reload) => {
      const item = l as unknown as Lancamento
      if (item.status === 'pago') return null
      return (
        <Button
          key="pay"
          size="sm"
          variant="secondary"
          onClick={async () => {
            await api.financeiro.setStatus(item.id, 'pago')
            reload()
          }}
        >
          Marcar pago
        </Button>
      )
    },
  },
}

// ---------------------------------------------------------------------------

export function ModulePage({ moduleKey }: { moduleKey: ModuleKey }) {
  const config = modules[moduleKey]
  const adapter = adapters[moduleKey]
  // assistent: sem criar e sem excluir (espelha o controle da API).
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const { data, isLoading, refetch } = useQuery({
    queryKey: [...adapter.queryKey, debounced],
    queryFn: () => adapter.fetch(debounced),
  })

  function onSearch(value: string) {
    setSearch(value)
    window.clearTimeout((onSearch as unknown as { t?: number }).t)
    ;(onSearch as unknown as { t: number }).t = window.setTimeout(() => setDebounced(value), 350)
  }

  const items = ((data as unknown[] | undefined) ?? []).filter((item) => {
    if (!debounced || moduleKey === 'medicos' || moduleKey === 'pacientes') return true
    return JSON.stringify(item).toLowerCase().includes(debounced.toLowerCase())
  })

  async function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      const form = new FormData(event.currentTarget)
      const values: Record<string, string> = {}
      for (const [key, value] of form.entries()) values[key] = String(value)
      await adapter.create(values)
      setModalOpen(false)
      event.currentTarget.reset()
      await queryClient.invalidateQueries({ queryKey: adapter.queryKey })
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function onDelete(id: string) {
    if (!window.confirm('Excluir este registro?')) return
    setDeletingId(id)
    try {
      await adapter.remove(id)
      await queryClient.invalidateQueries({ queryKey: adapter.queryKey })
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Não foi possível excluir.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <>
      <PageHeader
        title={config.title}
        description={config.description}
        actions={
          adapter.fields.length > 0 && canWrite ? (
            <Button className="h-9 px-4" onClick={() => setModalOpen(true)}>
              <Plus aria-hidden="true" />
              {config.actionLabel}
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
              aria-label={config.searchPlaceholder}
              placeholder={config.searchPlaceholder}
              className="h-9 bg-background pl-9"
              value={search}
              onChange={(event) => onSearch(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2 md:ml-auto">
            {config.filters.map((filter) => (
              <Button key={filter} variant="outline" className="h-9 gap-2 font-normal">
                {filter}
                <ChevronDown className="text-muted-foreground" aria-hidden="true" />
              </Button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {config.columns.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    {column}
                  </th>
                ))}
                {(adapter.actions || (adapter.fields.length > 0 && canWrite)) && (
                  <th scope="col" className="whitespace-nowrap px-4 py-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Ações
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={config.columns.length + 1} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Carregando…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={config.columns.length + 1}>
                    <EmptyState
                      icon={Inbox}
                      title={config.emptyTitle}
                      description={config.emptyDescription}
                      className="py-16"
                    />
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const id = (item as { id: string }).id
                  return (
                    <tr key={id} className="border-t">
                      {adapter.rows(item as never).map((cell, index) => (
                        <td key={index} className="whitespace-nowrap px-4 py-3">
                          {cell as ReactNode}
                        </td>
                      ))}
                      {(adapter.actions || (adapter.fields.length > 0 && canWrite)) && (
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="flex items-center gap-1">
                            {adapter.actions?.(item as never, () => void refetch())}
                            {adapter.fields.length > 0 && canWrite && (
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={deletingId === id}
                                onClick={() => void onDelete(id)}
                              >
                                {deletingId === id ? 'Excluindo…' : 'Excluir'}
                              </Button>
                            )}
                          </span>
                        </td>
                      )}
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

      <Modal open={modalOpen} onOpenChange={setModalOpen} title={config.actionLabel}>
        <form onSubmit={(event) => void onCreate(event)} className="flex flex-col gap-4">
          {formError && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>
          )}
          {adapter.fields.map((field) => (
            <div key={field.name} className="flex flex-col gap-1.5">
              <Label htmlFor={`f-${field.name}`}>{field.label}</Label>
              {field.type === 'select' ? (
                <select
                  id={`f-${field.name}`}
                  name={field.name}
                  required={field.required}
                  className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring"
                  defaultValue={field.options?.[0]?.value}
                >
                  {field.options?.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  id={`f-${field.name}`}
                  name={field.name}
                  type={field.type ?? 'text'}
                  required={field.required}
                  placeholder={field.placeholder}
                  className="h-10 bg-card"
                  step={field.type === 'number' ? '0.01' : undefined}
                />
              )}
            </div>
          ))}
          <Button type="submit" className="h-11 w-full text-sm" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {saving ? 'Salvando…' : 'Salvar'}
          </Button>
        </form>
      </Modal>
    </>
  )
}
