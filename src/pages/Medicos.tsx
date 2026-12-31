import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Inbox, Plus, Search } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/alert-dialog'
import { DangerZone, RecordForm, type FieldDef, type FormValues } from '@/components/modules/record-dialog'
import { api } from '@/lib/api'
import type { Medico } from '@/lib/types'
import { useAuth } from '@/stores/auth'

export const MEDICO_FIELDS: FieldDef[] = [
  { name: 'nome', label: 'Nome', required: true, placeholder: 'Dr(a). Nome completo', full: true },
  { name: 'crm', label: 'CRM', required: true, placeholder: '123456' },
  { name: 'uf', label: 'UF do CRM', required: true, placeholder: 'BA' },
  { name: 'especialidade', label: 'Especialidade', required: true, placeholder: 'Ex.: Ortopedia' },
  { name: 'telefone', label: 'Telefone', type: 'tel', placeholder: '(71) 99999-9999' },
  { name: 'email', label: 'E-mail', type: 'email', placeholder: 'medico@email.com' },
  { name: 'ativo', label: 'Médico ativo (aparece nas seleções de cirurgia e agenda)', type: 'checkbox', full: true },
]

export function MedicosPage() {
  const queryClient = useQueryClient()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'

  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [especialidade, setEspecialidade] = useState('')
  const [status, setStatus] = useState('')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [ordenar, setOrdenar] = useState('nome')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Medico | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  const todos = useQuery({ queryKey: ['medicos', 'todos'], queryFn: () => api.medicos.list() })
  const lista = useQuery({
    queryKey: ['medicos', 'lista', debounced, especialidade, status, dataInicio, dataFim, ordenar],
    queryFn: () =>
      api.medicos.list({
        search: debounced || undefined,
        especialidade: especialidade || undefined,
        status: status || undefined,
        dataInicio: dataInicio || undefined,
        dataFim: dataFim || undefined,
        sort: ordenar === 'nome' ? undefined : ordenar,
      }),
  })

  const especialidades = useMemo(
    () =>
      [...new Set((todos.data ?? []).map((m) => m.especialidade).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [todos.data],
  )

  const items = lista.data ?? []
  const filtrando = Boolean(debounced || especialidade || status || dataInicio || dataFim || ordenar !== 'nome')

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: ['medicos'] })
  }

  async function criar(values: FormValues) {
    await api.medicos.create({
      nome: String(values['nome'] ?? '').trim(),
      crm: String(values['crm'] ?? '').trim(),
      uf: String(values['uf'] ?? '').trim().toUpperCase(),
      especialidade: String(values['especialidade'] ?? '').trim(),
      telefone: String(values['telefone'] ?? '').trim() || null,
      email: String(values['email'] ?? '').trim() || null,
      ativo: values['ativo'] === undefined ? true : Boolean(values['ativo']),
    })
    setCreateOpen(false)
    await reload()
  }

  async function editar(values: FormValues) {
    if (!editing) return
    await api.medicos.update(editing.id, {
      nome: String(values['nome'] ?? '').trim(),
      crm: String(values['crm'] ?? '').trim(),
      uf: String(values['uf'] ?? '').trim().toUpperCase(),
      especialidade: String(values['especialidade'] ?? '').trim(),
      telefone: String(values['telefone'] ?? '').trim() || null,
      email: String(values['email'] ?? '').trim() || null,
      ativo: Boolean(values['ativo']),
    })
    setEditing(null)
    await reload()
  }

  return (
    <>
      <PageHeader
        title="Médicos"
        description="Cadastro e gestão do corpo clínico atendido pelo secretariado."
        actions={
          canWrite ? (
            <Button className="h-9 px-4" onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />
              Novo médico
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
              aria-label="Buscar por nome, CRM ou especialidade"
              placeholder="Buscar por nome, CRM ou especialidade"
              className="h-9 bg-background pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            <select
              aria-label="Filtrar por especialidade"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={especialidade}
              onChange={(event) => setEspecialidade(event.target.value)}
            >
              <option value="">Todas as especialidades</option>
              {especialidades.map((esp) => (
                <option key={esp} value={esp}>
                  {esp}
                </option>
              ))}
            </select>
            <select
              aria-label="Filtrar por status"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option value="">Todos os status</option>
              <option value="ativo">Ativos</option>
              <option value="inativo">Inativos</option>
            </select>
            <Input
              type="date"
              aria-label="Filtrar por data de cadastro inicial"
              title="Cadastro de"
              className="h-9 w-auto bg-card"
              value={dataInicio}
              onChange={(event) => setDataInicio(event.target.value)}
            />
            <Input
              type="date"
              aria-label="Filtrar por data de cadastro final"
              title="Cadastro até"
              className="h-9 w-auto bg-card"
              value={dataFim}
              onChange={(event) => setDataFim(event.target.value)}
            />
            <select
              aria-label="Ordenar médicos"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={ordenar}
              onChange={(event) => setOrdenar(event.target.value)}
            >
              <option value="nome">Nome (A–Z)</option>
              <option value="recentes">Cadastro: mais recentes</option>
              <option value="antigos">Cadastro: mais antigos</option>
            </select>
            {filtrando ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearch('')
                  setDebounced('')
                  setEspecialidade('')
                  setStatus('')
                  setDataInicio('')
                  setDataFim('')
                  setOrdenar('nome')
                }}
              >
                Limpar filtros
              </Button>
            ) : null}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {['Nome', 'CRM', 'Especialidade', 'Contato', 'Cadastro', 'Status', 'Ações'].map((column) => (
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
                      title={filtrando ? `Nenhum resultado${debounced ? ` para "${debounced}"` : ''}` : 'Nenhum médico cadastrado'}
                      description={
                        filtrando
                          ? 'Tente outro nome, CRM, especialidade ou limpe os filtros.'
                          : 'Cadastre os médicos atendidos para vinculá-los a pacientes e cirurgias.'
                      }
                      className="py-16"
                    />
                  </td>
                </tr>
              ) : (
                items.map((medico) => (
                  <tr key={medico.id} className="border-t">
                    <td className="whitespace-nowrap px-4 py-3 font-medium">{medico.nome}</td>
                    <td className="whitespace-nowrap px-4 py-3">CRM {medico.crm}/{medico.uf}</td>
                    <td className="whitespace-nowrap px-4 py-3">{medico.especialidade}</td>
                    <td className="whitespace-nowrap px-4 py-3">{medico.telefone ?? medico.email ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {medico.createdAt ? new Date(medico.createdAt).toLocaleDateString('pt-BR') : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={medico.ativo ? 'success' : 'muted'}>{medico.ativo ? 'Ativo' : 'Inativo'}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Button size="sm" variant="secondary" onClick={() => setEditing(medico)}>
                        Detalhes
                      </Button>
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

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Novo médico" size="lg">
        <RecordForm
          fields={MEDICO_FIELDS}
          initial={{ ativo: true }}
          onSubmit={criar}
          submitLabel="Salvar médico"
          onCancel={() => setCreateOpen(false)}
        />
      </Modal>

      <Modal
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
        title="Detalhes do médico"
        size="lg"
      >
        {editing ? (
          <div className="flex flex-col gap-5">
            <RecordForm
              key={editing.id}
              fields={MEDICO_FIELDS}
              initial={{
                nome: editing.nome,
                crm: editing.crm,
                uf: editing.uf,
                especialidade: editing.especialidade,
                telefone: editing.telefone ?? '',
                email: editing.email ?? '',
                ativo: editing.ativo,
              }}
              onSubmit={editar}
              submitLabel="Salvar alterações"
              cancelLabel="Fechar"
              onCancel={() => setEditing(null)}
            />
            {type === 'admin' ? (
              <DangerZone
                description="Médicos com pacientes ou cirurgias vinculados não podem ser excluídos — nesse caso, desative o cadastro. A exclusão é permanente."
                buttonLabel="Excluir médico"
                onDelete={async () => {
                  await api.medicos.remove(editing.id)
                  setEditing(null)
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
