import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Inbox, Plus, Search } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/layout/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Modal } from '@/components/ui/alert-dialog'
import { DangerZone, RecordForm, type FieldDef, type FormValues } from '@/components/modules/record-dialog'
import { api } from '@/lib/api'
import type { Medico, Paciente } from '@/lib/types'
import { useAuth } from '@/stores/auth'

function fmtDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString('pt-BR')
}

function pacienteFields(medicos: Medico[]): FieldDef[] {
  return [
    { name: 'nome', label: 'Nome completo', required: true, placeholder: 'Nome do paciente', full: true },
    {
      name: 'sexo',
      label: 'Sexo',
      type: 'select',
      options: [
        { value: 'masculino', label: 'Masculino' },
        { value: 'feminino', label: 'Feminino' },
        { value: 'outro', label: 'Outro' },
      ],
    },
    { name: 'dataNascimento', label: 'Data de nascimento', type: 'date' },
    { name: 'cpf', label: 'CPF', placeholder: '000.000.000-00' },
    { name: 'rne', label: 'RNE', placeholder: 'Registro nacional de estrangeiro' },
    { name: 'passaporte', label: 'Passaporte', placeholder: 'Número do passaporte' },
    { name: 'carteirinha', label: 'Carteirinha / matrícula', placeholder: 'Número da carteirinha do convênio' },
    { name: 'convenio', label: 'Convênio', placeholder: 'Ex.: BRADESCO SAÚDE' },
    { name: 'plano', label: 'Plano', placeholder: 'Ex.: Enfermaria / Apartamento' },
    { name: 'email', label: 'E-mail', type: 'email', placeholder: 'paciente@email.com' },
    { name: 'telefone', label: 'Telefone', type: 'tel', placeholder: '(71) 99999-9999' },
    { name: 'celular', label: 'Celular', type: 'tel', placeholder: '(71) 99999-9999' },
    { name: 'whatsapp', label: 'Celular WhatsApp', type: 'tel', placeholder: '(71) 99999-9999' },
    {
      name: 'medicoId',
      label: 'Médico responsável',
      type: 'select',
      options: medicos.map((m) => ({ value: m.id, label: `${m.nome} · ${m.especialidade}` })),
    },
    { name: 'observacoes', label: 'Observações', type: 'textarea', full: true, placeholder: 'Informações adicionais do paciente' },
  ]
}

function payloadPaciente(values: FormValues) {
  return {
    nome: String(values['nome'] ?? '').trim(),
    cpf: String(values['cpf'] ?? '').trim() || null,
    carteirinha: String(values['carteirinha'] ?? '').trim() || null,
    convenio: String(values['convenio'] ?? '').trim() || null,
    plano: String(values['plano'] ?? '').trim() || null,
    dataNascimento: String(values['dataNascimento'] ?? '').trim() || null,
    sexo: (String(values['sexo'] ?? '').trim() || null) as 'masculino' | 'feminino' | 'outro' | null,
    rne: String(values['rne'] ?? '').trim() || null,
    passaporte: String(values['passaporte'] ?? '').trim() || null,
    email: String(values['email'] ?? '').trim() || null,
    telefone: String(values['telefone'] ?? '').trim() || null,
    celular: String(values['celular'] ?? '').trim() || null,
    whatsapp: String(values['whatsapp'] ?? '').trim() || null,
    medicoId: String(values['medicoId'] ?? '').trim() || null,
    observacoes: String(values['observacoes'] ?? '').trim() || null,
  }
}

export function PacientesPage() {
  const queryClient = useQueryClient()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const canWrite = type === 'admin' || type === 'user'
  const isMedico = type === 'medico'

  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [convenio, setConvenio] = useState('')
  const [medicoId, setMedicoId] = useState('')
  const [dataInicio, setDataInicio] = useState('')
  const [dataFim, setDataFim] = useState('')
  const [ordenar, setOrdenar] = useState('nome')
  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<Paciente | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search), 350)
    return () => window.clearTimeout(timer)
  }, [search])

  const todos = useQuery({ queryKey: ['pacientes', 'todos'], queryFn: () => api.pacientes.list() })
  const medicos = useQuery({ queryKey: ['medicos', 'todos'], queryFn: () => api.medicos.list(), enabled: !isMedico })
  const lista = useQuery({
    queryKey: ['pacientes', 'lista', debounced, convenio, medicoId, dataInicio, dataFim, ordenar],
    queryFn: () =>
      api.pacientes.list({
        search: debounced || undefined,
        convenio: convenio || undefined,
        medicoId: medicoId || undefined,
        dataInicio: dataInicio || undefined,
        dataFim: dataFim || undefined,
        sort: ordenar === 'nome' ? undefined : ordenar,
      }),
  })

  const convenios = useMemo(
    () =>
      [...new Set((todos.data ?? []).map((p) => p.convenio).filter((c): c is string => Boolean(c)))]
        .sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [todos.data],
  )
  const fields = useMemo(
    () => pacienteFields(medicos.data ?? []).filter((f) => !(isMedico && f.name === 'medicoId')),
    [medicos.data, isMedico],
  )
  const items = lista.data ?? []
  const filtrando = Boolean(debounced || convenio || medicoId || dataInicio || dataFim || ordenar !== 'nome')

  async function reload() {
    await queryClient.invalidateQueries({ queryKey: ['pacientes'] })
  }

  async function criar(values: FormValues) {
    await api.pacientes.create(payloadPaciente(values))
    setCreateOpen(false)
    await reload()
  }

  async function editar(values: FormValues) {
    if (!editing) return
    await api.pacientes.update(editing.id, payloadPaciente(values))
    setEditing(null)
    await reload()
  }

  return (
    <>
      <PageHeader
        title="Pacientes"
        description="Cadastro de pacientes, convênios e histórico de atendimentos."
        actions={
          canWrite ? (
            <Button className="h-9 px-4" onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" />
              Novo paciente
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
              aria-label="Buscar por nome, CPF ou carteirinha"
              placeholder="Buscar por nome, CPF ou carteirinha"
              className="h-9 bg-background pl-9"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 md:ml-auto">
            <select
              aria-label="Filtrar por convênio"
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm outline-none"
              value={convenio}
              onChange={(event) => setConvenio(event.target.value)}
            >
              <option value="">Todos os convênios</option>
              {convenios.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {!isMedico && (
              <select
                aria-label="Filtrar por médico responsável"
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
            )}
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
              aria-label="Ordenar pacientes"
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
                  setConvenio('')
                  setMedicoId('')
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
                {['Nome', 'CPF', 'Carteirinha', 'Convênio', 'Médico responsável', 'Telefone', 'Nascimento', 'Cadastro', 'Ações'].map((column) => (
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
                      title={filtrando ? `Nenhum resultado${debounced ? ` para "${debounced}"` : ''}` : 'Nenhum paciente cadastrado'}
                      description={
                        filtrando
                          ? 'Tente outro nome, CPF, carteirinha ou limpe os filtros.'
                          : 'Os pacientes cadastrados aparecerão nesta lista.'
                      }
                      className="py-16"
                    />
                  </td>
                </tr>
              ) : (
                items.map((paciente) => (
                  <tr key={paciente.id} className="border-t">
                    <td className="whitespace-nowrap px-4 py-3 font-medium">{paciente.nome}</td>
                    <td className="whitespace-nowrap px-4 py-3">{paciente.cpf ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{paciente.carteirinha ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{paciente.convenio ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{paciente.medicoNome ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{paciente.telefone ?? '—'}</td>
                    <td className="whitespace-nowrap px-4 py-3">{fmtDate(paciente.dataNascimento)}</td>
                    <td className="whitespace-nowrap px-4 py-3">{fmtDate(paciente.createdAt ?? null)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Button size="sm" variant="secondary" onClick={() => setEditing(paciente)}>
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

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Novo paciente" size="lg">
        <RecordForm
          fields={fields}
          onSubmit={criar}
          submitLabel="Salvar paciente"
          onCancel={() => setCreateOpen(false)}
        />
      </Modal>

      <Modal
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
        title="Detalhes do paciente"
        size="lg"
      >
        {editing ? (
          <div className="flex flex-col gap-5">
            <RecordForm
              key={editing.id}
              fields={fields}
              initial={{
                nome: editing.nome,
                cpf: editing.cpf ?? '',
                rne: editing.rne ?? '',
                passaporte: editing.passaporte ?? '',
                carteirinha: editing.carteirinha ?? '',
                convenio: editing.convenio ?? '',
                plano: editing.plano ?? '',
                sexo: editing.sexo ?? '',
                dataNascimento: editing.dataNascimento ? editing.dataNascimento.slice(0, 10) : '',
                email: editing.email ?? '',
                telefone: editing.telefone ?? '',
                celular: editing.celular ?? '',
                whatsapp: editing.whatsapp ?? '',
                medicoId: editing.medicoId ?? '',
                observacoes: editing.observacoes ?? '',
              }}
              onSubmit={editar}
              submitLabel="Salvar alterações"
              cancelLabel="Fechar"
              onCancel={() => setEditing(null)}
            />
            {type === 'admin' ? (
              <DangerZone
                description="Pacientes com cirurgias registradas não podem ser excluídos. Use esta opção para remover cadastros duplicados ou sem vínculos. A exclusão é permanente."
                buttonLabel="Excluir paciente"
                onDelete={async () => {
                  await api.pacientes.remove(editing.id)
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
