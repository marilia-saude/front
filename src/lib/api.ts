import type {
  AdminUser,
  Agendamento,
  ArquivoInfo,
  AuthSession,
  Autorizacao,
  Bloqueio,
  Cirurgia,
  Device,
  Evolucao,
  Lancamento,
  Medico,
  OpmeFormItem,
  OpmeItem,
  Paciente,
  PacienteSexo,
  RealizadasResumo,
  RelatorioDados,
  RelatorioFiltros,
  RelatorioSalvo,
  SolicitacaoItem,
  SolicitacaoResumo,
  Sugestoes,
  User,
} from '@/lib/types'

type PacienteInput = {
  nome: string
  cpf?: string | null
  carteirinha?: string | null
  dataNascimento?: string | null
  convenio?: string | null
  telefone?: string | null
  sexo?: PacienteSexo | null
  rne?: string | null
  passaporte?: string | null
  plano?: string | null
  email?: string | null
  celular?: string | null
  whatsapp?: string | null
  medicoId?: string | null
  observacoes?: string | null
}

type CirurgiaInput = Partial<Cirurgia> & {
  pacienteId: string
  medicoId?: string
  procedimento?: string
  opme?: OpmeFormItem[]
  validarCompleto?: boolean
}

const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''
const API_PREFIX = `${BASE_URL}/api/v1`
const DEVICE_STORAGE_KEY = 'mm.deviceId'

/** Identificador persistente do computador/navegador (usado na autorização de dispositivos). */
export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_STORAGE_KEY)
    if (existing && existing.trim()) return existing.trim()
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem(DEVICE_STORAGE_KEY, generated)
    return generated
  } catch {
    return 'dispositivo-local'
  }
}

export function getDeviceName(): string {
  try {
    const ua = navigator.userAgent || ''
    const platform = /Windows/i.test(ua)
      ? 'Windows'
      : /Mac/i.test(ua)
        ? 'Mac'
        : /Android/i.test(ua)
          ? 'Android'
          : /iPhone|iPad/i.test(ua)
            ? 'iOS'
            : /Linux/i.test(ua)
              ? 'Linux'
              : 'Computador'
    return `Navegador em ${platform}`
  } catch {
    return 'Computador'
  }
}

export class ApiError extends Error {
  status: number
  code?: string
  details: Record<string, unknown>

  constructor(message: string, status: number, payload?: Envelope<unknown>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = typeof payload?.code === 'string' ? payload.code : undefined
    this.details = payload && typeof payload === 'object' ? { ...payload } : {}
  }
}

function readToken(): string | null {
  try {
    const raw = localStorage.getItem('mm.auth')
    if (!raw) return null
    const parsed = JSON.parse(raw) as { state?: { token?: string | null } }
    return parsed.state?.token ?? null
  } catch {
    return null
  }
}

interface Envelope<T> {
  success: boolean
  data?: T
  message?: string
  code?: string
  email?: string
  [key: string]: unknown
}

const TECHNICAL =
  /\b(fetch|network|econn|enotfound|etimedout|timeout|mongo|mongoose|undefined|null|typeerror|stack|socket|xhr|abort)\b/i

function friendlyMessage(path: string, status: number, message?: string, code?: string): string {
  // Erros de dispositivo/2FA têm prioridade sobre a mensagem genérica de login.
  const deviceCodes = ['DEVICE_PENDING', 'DEVICE_REVOKED', 'DEVICE_INVALID', 'DEVICE_NOT_AUTHORIZED', 'SESSION_DEVICE_REQUIRED']
  if (status === 401 && path === '/auth/login' && !code) return 'E-mail ou senha incorretos.'
  if (code && deviceCodes.includes(code) && message && message.trim()) return message.trim()
  if (status >= 500) return 'Tivemos um problema momentâneo. Tente de novo em instantes.'
  if (status === 401) return 'Sua sessão expirou. Entre novamente.'
  if (message && message.trim() && !TECHNICAL.test(message)) return message.trim()
  if (status === 0) return 'Falha na conexão. Verifique sua internet e tente novamente.'
  if (status === 400) return 'Confira os dados informados e tente novamente.'
  if (status === 403) return 'Você não tem permissão para esta ação.'
  if (status === 404) return 'Não encontramos o que você procura.'
  if (status === 409) return 'Esse registro já existe.'
  if (status === 429) return 'Muitas tentativas. Aguarde um instante e tente novamente.'
  return 'Não foi possível concluir a solicitação.'
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = readToken()
  const deviceId = getDeviceId()

  let response: Response
  try {
    response = await fetch(`${API_PREFIX}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Device-Id': deviceId,
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init.headers ?? {}),
      },
    })
  } catch {
    throw new ApiError(friendlyMessage(path, 0), 0)
  }

  const payload = (await response.json().catch(() => null)) as Envelope<T> | null

  if (!response.ok || !payload?.success) {
    const code = payload?.code
    if (
      typeof code === 'string' &&
      (code === 'DEVICE_REVOKED' || code === 'DEVICE_NOT_AUTHORIZED' || code === 'SESSION_DEVICE_REQUIRED')
    ) {
      // Dispositivo revogado/sessão sem vínculo: encerra a sessão e volta ao login.
      try {
        localStorage.removeItem('mm.auth')
      } catch {
        // ignora armazenamento indisponível
      }
      if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
        window.location.replace('/login?aviso=dispositivo-bloqueado')
      }
    }
    throw new ApiError(
      friendlyMessage(path, response.status, payload?.message, payload?.code),
      response.status,
      payload ?? undefined,
    )
  }

  return payload.data as T
}

function query(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const encoded = search.toString()
  return encoded ? `?${encoded}` : ''
}

export const api = {
  auth: {
    register: (input: { name: string; email: string; password: string }) =>
      request<{ user: User; message: string; verificationSent: boolean; verificationUrl: string | null }>(
        '/auth/register',
        { method: 'POST', body: JSON.stringify(input) },
      ),
    login: (input: { email: string; password: string; deviceId?: string; deviceName?: string }) =>
      request<AuthSession>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
    verifyEmail: (token: string) =>
      request<{ verified: true; message: string }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token }),
      }),
    resendVerification: (email: string) =>
      request<{ message: string; verificationUrl: string | null }>('/auth/resend-verification', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    forgotPassword: (email: string) =>
      request<{ message: string; resetUrl: string | null }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    resetPassword: (input: { token: string; password: string }) =>
      request<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
  },

  users: {
    me: () => request<User>('/users/me'),
    deleteMe: () => request<{ message: string }>('/users/me', { method: 'DELETE' }),
    list: () => request<AdminUser[]>('/users'),
    create: (input: {
      name: string
      email: string
      password: string
      type: 'user' | 'admin' | 'assistent' | 'medico'
      medicoId?: string | null
      plan?: string
      status: 'active' | 'inactive' | 'blocked'
    }) => request<AdminUser>('/users', { method: 'POST', body: JSON.stringify(input) }),
    update: (
      id: string,
      input: {
        name?: string
        email?: string
        password?: string
        type?: 'user' | 'admin' | 'assistent' | 'medico'
        medicoId?: string | null
        status?: 'active' | 'inactive' | 'blocked'
      },
    ) => request<AdminUser>(`/users/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    devices: (id: string) => request<Device[]>(`/users/${id}/devices`),
    updateDevice: (id: string, deviceId: string, status: 'authorized' | 'revoked') =>
      request<Device>(`/users/${id}/devices/${encodeURIComponent(deviceId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    setStatus: (id: string, status: 'active' | 'inactive' | 'blocked') =>
      request<AdminUser>(`/users/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    setPassword: (id: string, newPassword: string) =>
      request<{ message: string }>(`/users/${id}/password`, {
        method: 'PATCH',
        body: JSON.stringify({ newPassword }),
      }),
  },

  medicos: {
    list: (
      filters?:
        | string
        | { search?: string; especialidade?: string; status?: string; dataInicio?: string; dataFim?: string; sort?: string },
    ) => {
      const params = typeof filters === 'string' ? { search: filters } : filters ?? {}
      return request<Medico[]>(`/medicos${query(params)}`)
    },
    create: (input: { nome: string; crm: string; uf: string; especialidade: string; telefone?: string | null; email?: string | null; ativo?: boolean }) =>
      request<Medico>('/medicos', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: Partial<Medico>) =>
      request<Medico>(`/medicos/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/medicos/${id}`, { method: 'DELETE' }),
  },

  pacientes: {
    list: (
      filters?:
        | string
        | { search?: string; convenio?: string; medicoId?: string; dataInicio?: string; dataFim?: string; sort?: string },
    ) => {
      const params = typeof filters === 'string' ? { search: filters } : filters ?? {}
      return request<Paciente[]>(`/pacientes${query(params)}`)
    },
    create: (input: PacienteInput) =>
      request<Paciente>('/pacientes', { method: 'POST', body: JSON.stringify(input) }),
    update: (id: string, input: Partial<Paciente>) =>
      request<Paciente>(`/pacientes/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/pacientes/${id}`, { method: 'DELETE' }),
  },

  cirurgias: {
    list: (filters: {
      etapa?: string
      status?: string
      medicoId?: string
      pacienteId?: string
      atrasoHospital?: string | number
      atrasoConvenio?: string | number
      liminar?: string | number
      parcial?: string | number
    } = {}) => request<Cirurgia[]>(`/cirurgias${query(filters)}`),
    pipeline: () => request<{ etapas: string[]; totais: Record<string, number> }>('/cirurgias/pipeline'),
    get: (id: string) => request<Cirurgia>(`/cirurgias/${id}`),
    sugestoes: () => request<Sugestoes>('/cirurgias/sugestoes'),
    create: (input: CirurgiaInput) =>
      request<Cirurgia>('/cirurgias', { method: 'POST', body: JSON.stringify(input) }),
    advance: (id: string, etapa: string) =>
      request<Cirurgia>(`/cirurgias/${id}/avancar`, { method: 'PATCH', body: JSON.stringify({ etapa }) }),
    update: (id: string, input: Partial<Cirurgia> & { opme?: OpmeFormItem[]; validarCompleto?: boolean }) =>
      request<Cirurgia>(`/cirurgias/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/cirurgias/${id}`, { method: 'DELETE' }),
    evolucoes: {
      list: (cirurgiaId: string) => request<Evolucao[]>(`/cirurgias/${cirurgiaId}/evolucoes`),
      create: (cirurgiaId: string, texto: string) =>
        request<Evolucao>(`/cirurgias/${cirurgiaId}/evolucoes`, { method: 'POST', body: JSON.stringify({ texto }) }),
    },
    solicitacoes: (filters: {
      search?: string
      solicitacao?: string
      medicoId?: string
      hospital?: string
      convenio?: string
      atrasoHospital?: string | number
      atrasoConvenio?: string | number
      liminar?: string | number
      parcial?: string | number
    } = {}) => request<SolicitacaoItem[]>(`/cirurgias/solicitacoes${query(filters)}`),
    solicitacoesResumo: () => request<SolicitacaoResumo>('/cirurgias/solicitacoes/resumo'),
    setSolicitacao: (id: string, solicitacao: string) =>
      request<Cirurgia>(`/cirurgias/${id}/solicitacao`, { method: 'PATCH', body: JSON.stringify({ solicitacao }) }),
    setCobranca: (id: string, cobranca: string) =>
      request<Cirurgia>(`/cirurgias/${id}/cobranca`, { method: 'PATCH', body: JSON.stringify({ cobranca }) }),
    realizadas: (filters: { search?: string; medicoId?: string; hospital?: string; convenio?: string; cobranca?: string; alertas?: string } = {}) =>
      request<SolicitacaoItem[]>(`/cirurgias/realizadas${query(filters)}`),
    realizadasResumo: () => request<RealizadasResumo>('/cirurgias/realizadas/resumo'),
  },

  autorizacoes: {
    list: (filters: { cirurgiaId?: string; status?: string } = {}) =>
      request<Autorizacao[]>(`/autorizacoes${query(filters)}`),
    create: (input: { cirurgiaId: string; convenio: string; guia?: string | null; validade?: string | null; observacoes?: string | null }) =>
      request<Autorizacao>('/autorizacoes', { method: 'POST', body: JSON.stringify(input) }),
    setStatus: (id: string, status: string) =>
      request<Autorizacao>(`/autorizacoes/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    remove: (id: string) => request<{ message: string }>(`/autorizacoes/${id}`, { method: 'DELETE' }),
  },

  opme: {
    list: (cirurgiaId?: string) => request<OpmeItem[]>(`/opme${query({ cirurgiaId })}`),
    create: (input: { cirurgiaId: string; item: string; descricao?: string | null; fornecedor?: string | null; quantidade?: number }) =>
      request<OpmeItem>('/opme', { method: 'POST', body: JSON.stringify(input) }),
    setStatus: (id: string, status: string) =>
      request<OpmeItem>(`/opme/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    remove: (id: string) => request<{ message: string }>(`/opme/${id}`, { method: 'DELETE' }),
  },

  agenda: {
    list: (filters?: string | { cirurgiaId?: string; medicoId?: string }) => {
      const params = typeof filters === 'string' ? { cirurgiaId: filters } : filters ?? {}
      return request<Agendamento[]>(`/agenda${query(params)}`)
    },
    create: (input: { cirurgiaId: string; data: string; sala?: string | null; observacoes?: string | null }) =>
      request<Agendamento>('/agenda', { method: 'POST', body: JSON.stringify(input) }),
    setStatus: (id: string, status: string) =>
      request<Agendamento>(`/agenda/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    remove: (id: string) => request<{ message: string }>(`/agenda/${id}`, { method: 'DELETE' }),
    bloqueios: {
      list: (filters: { medicoId?: string } = {}) => request<Bloqueio[]>(`/agenda/bloqueios${query(filters)}`),
      create: (input: { medicoId: string; dataInicio: string; dataFim?: string; turno?: string; motivo?: string | null }) =>
        request<Bloqueio>('/agenda/bloqueios', { method: 'POST', body: JSON.stringify(input) }),
      remove: (id: string) => request<{ message: string }>(`/agenda/bloqueios/${id}`, { method: 'DELETE' }),
    },
  },

  financeiro: {
    list: (filters: { tipo?: string; status?: string; medicoId?: string; pacienteId?: string; cirurgiaId?: string } = {}) =>
      request<Lancamento[]>(`/financeiro${query(filters)}`),
    resumo: () =>
      request<{ receitasPagas: number; despesasPagas: number; saldo: number; pendente: number }>('/financeiro/resumo'),
    create: (input: {
      tipo: string
      valor: number
      descricao: string
      categoria?: string | null
      data: string
      status?: string
      cirurgiaId?: string | null
      pacienteId?: string | null
      medicoId?: string | null
    }) => request<Lancamento>('/financeiro', { method: 'POST', body: JSON.stringify(input) }),
    update: (
      id: string,
      input: Partial<{
        tipo: string
        valor: number
        descricao: string
        categoria: string | null
        data: string
        status: string
        cirurgiaId: string | null
        pacienteId: string | null
        medicoId: string | null
      }>,
    ) => request<Lancamento>(`/financeiro/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
    setStatus: (id: string, status: string) =>
      request<Lancamento>(`/financeiro/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    remove: (id: string) => request<{ message: string }>(`/financeiro/${id}`, { method: 'DELETE' }),
  },

  relatorios: {
    gerar: (filtros: RelatorioFiltros) =>
      request<RelatorioDados>('/relatorios/gerar', { method: 'POST', body: JSON.stringify(filtros) }),
    porCirurgia: (cirurgiaId: string) => request<RelatorioDados>(`/relatorios/cirurgia/${cirurgiaId}`),
    list: (filters: {
      search?: string
      tipo?: string
      dataInicio?: string
      dataFim?: string
      medicoId?: string
      pacienteId?: string
    } = {}) => request<RelatorioSalvo[]>(`/relatorios${query(filters)}`),
    get: (id: string) => request<RelatorioSalvo>(`/relatorios/${id}`),
    create: (input: RelatorioFiltros & { nome: string; descricao?: string | null }) =>
      request<RelatorioSalvo>('/relatorios', { method: 'POST', body: JSON.stringify(input) }),
    remove: (id: string) => request<{ message: string }>(`/relatorios/${id}`, { method: 'DELETE' }),
  },

  arquivos: {
    list: (filters: {
      medicoId?: string
      pacienteId?: string
      prontuarioId?: string
      cirurgiaId?: string
      tipo?: string
      hospital?: string
      ambiente?: string
      medico?: string
      paciente?: string
      search?: string
      dataInicio?: string
      dataFim?: string
      page?: number
      limit?: number
    } = {}) => request<ArquivoInfo[]>(`/arquivos${query(filters)}`),
    get: (id: string) => request<ArquivoInfo>(`/arquivos/${id}`),
    upload: (input: {
      nomeOriginal: string
      contentType?: string
      base64: string
      tipo: string
      medicoId: string
      pacienteId: string
      prontuarioId?: string
      cirurgiaId?: string
      hospital?: string
      data?: string
      observacoes?: string
    }) =>
      request<ArquivoInfo>('/arquivos', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    update: (
      id: string,
      input: {
        nomeOriginal?: string
        contentType?: string
        base64?: string
        tipo?: string
        medicoId?: string
        pacienteId?: string
        prontuarioId?: string | null
        cirurgiaId?: string | null
        hospital?: string | null
        data?: string
        observacoes?: string | null
      },
    ) =>
      request<ArquivoInfo>(`/arquivos/${id}`, {
        method: 'PUT',
        body: JSON.stringify(input),
      }),
    remove: (id: string) =>
      request<{ message: string; id: string; path: string }>(`/arquivos/${id}`, { method: 'DELETE' }),
    /** Baixa o arquivo autenticado (funciona para Bunny e para o fallback no banco). */
    downloadFile: async (id: string, inline = false): Promise<Blob> => {
      const token = readToken()
      const deviceId = getDeviceId()
      let response: Response
      try {
        response = await fetch(`${API_PREFIX}/arquivos/${id}/download${inline ? '?inline=1' : ''}`, {
          headers: {
            'X-Device-Id': deviceId,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        })
      } catch {
        throw new ApiError(friendlyMessage('', 0), 0)
      }
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as Envelope<unknown> | null
        throw new ApiError(
          friendlyMessage('', response.status, payload?.message ?? undefined, payload?.code),
          response.status,
          payload ?? undefined,
        )
      }
      return response.blob()
    },
  },
}

/** Abre o arquivo salvo em nova aba (PDF/imagem inline) usando a rota autenticada. */
export async function abrirArquivoSalvo(id: string): Promise<void> {
  const janela = window.open('', '_blank')
  try {
    const blob = await api.arquivos.downloadFile(id, true)
    const url = URL.createObjectURL(blob)
    if (janela) janela.location.href = url
    else window.location.href = url
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (cause) {
    janela?.close()
    throw cause
  }
}
