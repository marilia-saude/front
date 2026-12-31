import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Loader2, MonitorSmartphone, Pencil, Plus, ShieldCheck, UserCog, X } from 'lucide-react'
import { PageHeader } from '@/components/layout/page-header'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/alert-dialog'
import { EmptyState } from '@/components/empty-state'
import { api } from '@/lib/api'
import type { AdminUser, Device, Medico, UserType } from '@/lib/types'
import { useAuth } from '@/stores/auth'

const TYPE_LABEL: Record<UserType, string> = {
  admin: 'Administrador',
  user: 'Secretariado',
  assistent: 'Assistente',
  medico: 'Médico',
}

const STATUS_LABEL: Record<AdminUser['status'], string> = {
  active: 'Ativo',
  inactive: 'Inativo',
  blocked: 'Bloqueado',
}

const DEVICE_LABEL: Record<Device['status'], string> = {
  pending: 'Aguardando autorização',
  authorized: 'Autorizado',
  revoked: 'Bloqueado',
}

type UserForm = {
  name: string
  email: string
  password: string
  type: UserType
  status: AdminUser['status']
  medicoId: string
}

const EMPTY_FORM: UserForm = {
  name: '',
  email: '',
  password: '',
  type: 'user',
  status: 'active',
  medicoId: '',
}

function formatDateTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('pt-BR')
}

export function GestaoPage() {
  const queryClient = useQueryClient()
  const meId = useAuth((state) => state.user?.id)
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['admin', 'users'], queryFn: () => api.users.list() })
  const medicos = useQuery({ queryKey: ['medicos'], queryFn: () => api.medicos.list() })
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [form, setForm] = useState<UserForm>(EMPTY_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [actingId, setActingId] = useState<string | null>(null)
  const [devicesUser, setDevicesUser] = useState<AdminUser | null>(null)
  const [deviceError, setDeviceError] = useState<string | null>(null)
  const [deviceBusy, setDeviceBusy] = useState<string | null>(null)

  const users = data ?? []
  const medicosList = (medicos.data ?? []) as Medico[]

  const devices = useQuery({
    queryKey: ['admin', 'devices', devicesUser?.id],
    queryFn: () => api.users.devices(devicesUser?.id ?? ''),
    enabled: devicesUser !== null,
  })

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(user: AdminUser) {
    setEditing(user)
    setForm({
      name: user.name,
      email: user.email,
      password: '',
      type: user.type,
      status: user.status,
      medicoId: user.medicoId ?? '',
    })
    setFormError(null)
    setModalOpen(true)
  }

  function openDevices(user: AdminUser) {
    setDeviceError(null)
    setDevicesUser(user)
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    setSaving(true)
    try {
      if (form.type === 'medico' && !form.medicoId) {
        setFormError('Selecione o médico vinculado a este usuário.')
        setSaving(false)
        return
      }
      const medicoId = form.type === 'medico' ? form.medicoId : null
      if (editing) {
        const patch: Record<string, string | null> = {
          name: form.name,
          email: form.email,
          type: form.type,
          status: form.status,
          medicoId,
        }
        if (form.password) patch['password'] = form.password
        await api.users.update(editing.id, patch)
      } else {
        if (form.password.length < 8) {
          setFormError('A senha deve ter pelo menos 8 caracteres.')
          setSaving(false)
          return
        }
        await api.users.create({
          name: form.name,
          email: form.email,
          password: form.password,
          type: form.type,
          status: form.status,
          medicoId,
        })
      }
      setModalOpen(false)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
    } catch (cause) {
      setFormError(cause instanceof Error ? cause.message : 'Não foi possível salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleStatus(user: AdminUser) {
    const next = user.status === 'active' ? 'inactive' : 'active'
    if (user.id === meId && next !== 'active') {
      window.alert('Você não pode desativar a própria conta.')
      return
    }
    setActingId(user.id)
    try {
      await api.users.setStatus(user.id, next)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Não foi possível alterar o status.')
    } finally {
      setActingId(null)
    }
  }

  async function resetPassword(user: AdminUser) {
    const nova = window.prompt(`Nova senha para ${user.email} (mínimo 8 caracteres):`, '')
    if (!nova) return
    if (nova.length < 8) {
      window.alert('A senha deve ter pelo menos 8 caracteres.')
      return
    }
    setActingId(user.id)
    try {
      await api.users.setPassword(user.id, nova)
      window.alert('Senha redefinida com sucesso.')
    } catch (cause) {
      window.alert(cause instanceof Error ? cause.message : 'Não foi possível redefinir a senha.')
    } finally {
      setActingId(null)
    }
  }

  async function updateDevice(user: AdminUser, deviceId: string, status: 'authorized' | 'revoked') {
    setDeviceError(null)
    setDeviceBusy(deviceId)
    try {
      await api.users.updateDevice(user.id, deviceId, status)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'devices', user.id] })
    } catch (cause) {
      setDeviceError(cause instanceof Error ? cause.message : 'Não foi possível alterar o dispositivo.')
    } finally {
      setDeviceBusy(null)
    }
  }

  return (
    <>
      <PageHeader
        title="Gestão de usuários"
        description="Criar, ativar, desativar e mudar o nível de acesso da equipe. Autorize também os computadores de cada usuário."
        actions={
          <Button className="h-9 px-4" onClick={openCreate}>
            <Plus aria-hidden="true" />
            Novo usuário
          </Button>
        }
      />

      <Card className="gap-0 py-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/60">
              <tr>
                {['Nome', 'E-mail', 'Nível', 'Status', 'Ações'].map((column) => (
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
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    Carregando…
                  </td>
                </tr>
              ) : isError ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10">
                    <EmptyState
                      icon={UserCog}
                      title="Não foi possível carregar os usuários"
                      description="Verifique se a API está no ar e se sua sessão é de administrador. Tente novamente."
                      className="py-10"
                    />
                    <div className="flex justify-center pb-8">
                      <Button variant="outline" onClick={() => void refetch()}>
                        Tentar novamente
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      icon={UserCog}
                      title="Nenhum usuário"
                      description="Cadastre a equipe para controlar o acesso ao painel."
                      className="py-16"
                    />
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="border-t">
                    <td className="whitespace-nowrap px-4 py-3 font-medium">
                      {user.name}
                      {user.id === meId && (
                        <span className="ml-2 text-xs text-muted-foreground">(você)</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{user.email}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge
                        variant={
                          user.type === 'admin'
                            ? 'default'
                            : user.type === 'assistent'
                              ? 'muted'
                              : user.type === 'medico'
                                ? 'outline'
                                : 'secondary'
                        }
                      >
                        <ShieldCheck className="size-3" aria-hidden="true" />
                        {TYPE_LABEL[user.type]}
                      </Badge>
                      {user.type === 'medico' && user.medicoId ? (
                        <span className="ml-2 text-xs text-muted-foreground">
                          {medicosList.find((m) => m.id === user.medicoId)?.nome ?? 'Médico vinculado'}
                        </span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <Badge variant={user.status === 'active' ? 'success' : user.status === 'blocked' ? 'destructive' : 'muted'}>
                        {STATUS_LABEL[user.status]}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="flex flex-wrap items-center gap-1">
                        <Button size="sm" variant="ghost" disabled={actingId === user.id} onClick={() => openEdit(user)}>
                          <Pencil aria-hidden="true" />
                          Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={actingId === user.id}
                          onClick={() => void toggleStatus(user)}
                        >
                          {user.status === 'active' ? 'Desativar' : 'Ativar'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openDevices(user)}
                        >
                          <MonitorSmartphone aria-hidden="true" />
                          Dispositivos
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={actingId === user.id}
                          onClick={() => void resetPassword(user)}
                        >
                          Nova senha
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
          <span>{users.length} usuário(s)</span>
          <span>Alterações valem na hora (a API relê o banco a cada requisição)</span>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? 'Editar usuário' : 'Novo usuário'}
      >
        <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
          {formError && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="u-name">Nome</Label>
            <Input
              id="u-name"
              required
              className="h-10 bg-card"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="u-email">E-mail</Label>
            <Input
              id="u-email"
              type="email"
              required
              className="h-10 bg-card"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="u-password">
              {editing ? 'Nova senha (em branco mantém)' : 'Senha (mínimo 8 caracteres)'}
            </Label>
            <Input
              id="u-password"
              type="password"
              autoComplete="new-password"
              required={!editing}
              className="h-10 bg-card"
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-type">Nível de acesso</Label>
              <select
                id="u-type"
                className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring"
                value={form.type}
                onChange={(event) => {
                  const type = event.target.value as UserType
                  setForm({ ...form, type, medicoId: type === 'medico' ? form.medicoId : '' })
                }}
              >
                <option value="assistent">Assistente</option>
                <option value="user">Secretariado</option>
                <option value="medico">Médico</option>
                <option value="admin">Administrador</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-status">Status</Label>
              <select
                id="u-status"
                className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring"
                value={form.status}
                onChange={(event) => setForm({ ...form, status: event.target.value as AdminUser['status'] })}
              >
                <option value="active">Ativo</option>
                <option value="inactive">Inativo</option>
                <option value="blocked">Bloqueado</option>
              </select>
            </div>
          </div>
          {form.type === 'medico' && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="u-medico">Médico vinculado</Label>
              <select
                id="u-medico"
                required
                className="h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus-visible:border-ring"
                value={form.medicoId}
                onChange={(event) => setForm({ ...form, medicoId: event.target.value })}
              >
                <option value="">Selecione o médico…</option>
                {medicosList.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome} · CRM {m.crm}/{m.uf}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                O usuário tipo Médico acessa somente os processos vinculados a este cadastro de médico.
              </p>
            </div>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Inativo e bloqueado perdem o acesso na hora. Assistente não exclui nem vê o financeiro. Médico acessa apenas
            os próprios processos. Todos entram com verificação em duas etapas.
          </p>
          <Button type="submit" className="h-11 w-full text-sm" disabled={saving}>
            {saving && <Loader2 className="animate-spin" aria-hidden="true" />}
            {saving ? 'Salvando…' : 'Salvar'}
          </Button>
        </form>
      </Modal>

      <Modal
        open={devicesUser !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDevicesUser(null)
            setDeviceError(null)
          }
        }}
        title={devicesUser ? `Dispositivos de ${devicesUser.name}` : 'Dispositivos'}
        size="lg"
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            Somente computadores autorizados conseguem entrar na conta deste usuário. Ao revogar, a sessão atual do
            dispositivo é encerrada na hora.
          </p>
          {deviceError ? (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{deviceError}</p>
          ) : null}
          {devices.isLoading ? (
            <p className="text-sm text-muted-foreground">Carregando dispositivos…</p>
          ) : (devices.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum computador registrado ainda. O primeiro acesso deste usuário aparecerá aqui aguardando autorização.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {(devices.data ?? []).map((device) => (
                <li
                  key={device.deviceId}
                  className="flex flex-col gap-2 rounded-xl border bg-background p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{device.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Último acesso: {formatDateTime(device.lastSeenAt)}
                      {device.authorizedAt ? ` · Autorizado em ${formatDateTime(device.authorizedAt)}` : ''}
                    </p>
                    <Badge
                      className="mt-1"
                      variant={
                        device.status === 'authorized' ? 'success' : device.status === 'revoked' ? 'destructive' : 'muted'
                      }
                    >
                      {DEVICE_LABEL[device.status] ?? device.status}
                    </Badge>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {device.status !== 'authorized' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={deviceBusy === device.deviceId || !devicesUser}
                        onClick={() => devicesUser && void updateDevice(devicesUser, device.deviceId, 'authorized')}
                      >
                        {deviceBusy === device.deviceId ? (
                          <Loader2 className="animate-spin" aria-hidden="true" />
                        ) : (
                          <Check aria-hidden="true" />
                        )}
                        Autorizar
                      </Button>
                    )}
                    {device.status !== 'revoked' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={deviceBusy === device.deviceId || !devicesUser}
                        onClick={() => devicesUser && void updateDevice(devicesUser, device.deviceId, 'revoked')}
                      >
                        {deviceBusy === device.deviceId ? (
                          <Loader2 className="animate-spin" aria-hidden="true" />
                        ) : (
                          <X aria-hidden="true" />
                        )}
                        Revogar
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>
    </>
  )
}
