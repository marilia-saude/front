export type UserType = 'user' | 'admin' | 'assistent'

export interface User {
  id: string
  name: string
  email: string
  type: UserType
  role?: UserType
  plan: string
  emailVerified?: boolean
  status?: 'active' | 'inactive' | 'blocked'
}

export interface AuthSession {
  token: string
  user: User
}

export type AdminUserStatus = 'active' | 'inactive' | 'blocked'

export interface AdminUser extends User {
  status: AdminUserStatus
  emailVerified: boolean
  createdAt: string
}

export interface Medico {
  id: string
  userId: string
  nome: string
  crm: string
  uf: string
  especialidade: string
  telefone: string | null
  email: string | null
  ativo: boolean
}

export interface Paciente {
  id: string
  userId: string
  nome: string
  cpf: string | null
  dataNascimento: string | null
  convenio: string | null
  telefone: string | null
  medicoId: string | null
  observacoes: string | null
}

export type EtapaCirurgia =
  | 'solicitacao'
  | 'autorizacao'
  | 'opme'
  | 'agendada'
  | 'realizada'
  | 'faturamento'

export type SolicitacaoStatus =
  | 'pendente'
  | 'em_analise'
  | 'aguard_doc'
  | 'autorizada'
  | 'docs_enviados'
  | 'docs_recebidos'
  | 'realizada'
  | 'faturada'
  | 'negada'
  | 'cancelada'

export const SOLICITACAO_STATUS: SolicitacaoStatus[] = [
  'pendente',
  'em_analise',
  'aguard_doc',
  'autorizada',
  'docs_enviados',
  'docs_recebidos',
  'realizada',
  'faturada',
  'negada',
  'cancelada',
]

export interface SolicitacaoItem extends Cirurgia {
  pacienteNome: string
  medicoNome: string
  convenio: string | null
  diasNaEtapa: number
  temAutorizacaoPendente: boolean
  semaforo: { cor: 'verde' | 'amarelo' | 'vermelho'; motivo: string }
}

export interface SolicitacaoResumo {
  totais: Record<SolicitacaoStatus, number>
  total: number
  validadesVencendo: number
}

export interface RealizadasResumo {
  total: number
  realizadas: number
  faturadas: number
  pagas: number
  glosadas: number
  alertas: number
}

export interface Cirurgia {
  id: string
  userId: string
  pacienteId: string
  medicoId: string
  procedimento: string
  hospital: string | null
  dataPrevista: string | null
  etapa: EtapaCirurgia
  status: 'ativa' | 'concluida' | 'cancelada'
  observacoes: string | null
  solicitacao: SolicitacaoStatus
  tipo: 'eletiva' | 'urgencia'
  dataRealizacao: string | null
  cobranca: 'pendente' | 'faturada' | 'paga' | 'glosada'
  guia: string | null
  validadeAut: string | null
  alertaValidade: string | null
  envio: 'plataforma' | 'email' | null
  repasse: string | null
  motivo: string | null
}

export interface Autorizacao {
  id: string
  userId: string
  cirurgiaId: string
  guia: string | null
  convenio: string
  status: 'pendente' | 'aprovada' | 'negada'
  validade: string | null
  observacoes: string | null
}

export interface OpmeItem {
  id: string
  userId: string
  cirurgiaId: string
  item: string
  fornecedor: string | null
  quantidade: number
  status: 'solicitado' | 'aprovado' | 'entregue'
}

export interface Agendamento {
  id: string
  userId: string
  cirurgiaId: string
  data: string
  sala: string | null
  status: 'agendado' | 'realizado' | 'cancelado'
  observacoes: string | null
}

export interface Lancamento {
  id: string
  userId: string
  tipo: 'receita' | 'despesa'
  valor: number
  descricao: string
  categoria: string | null
  data: string
  status: 'pago' | 'pendente'
  cirurgiaId: string | null
}

export interface Evolucao {
  id: string
  userId: string
  cirurgiaId: string
  texto: string
  autor: string
  automatica: boolean
  createdAt: string
  updatedAt: string
}

export interface Bloqueio {
  id: string
  userId: string
  data: string
  turno: 'manha' | 'tarde' | 'dia'
  motivo: string | null
  createdAt: string
  updatedAt: string
}

export interface ArquivoInfo {
  id: string
  userId: string
  ambiente: string
  medicoId: string
  pacienteId: string
  prontuarioId: string | null
  tipo: string
  nomeOriginal: string
  extensao: string
  contentType: string
  tamanho: number
  hospital: string | null
  data: string
  observacoes: string | null
  path: string
  cdnUrl: string
  directUrl: string
  createdAt: string
  updatedAt: string
}
