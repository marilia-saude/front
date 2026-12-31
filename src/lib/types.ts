export type UserType = 'user' | 'admin' | 'assistent' | 'medico'

export interface User {
  id: string
  name: string
  email: string
  type: UserType
  role?: UserType
  plan: string
  emailVerified?: boolean
  status?: 'active' | 'inactive' | 'blocked'
  /** Vínculo do usuário tipo `medico` com o cadastro de médicos. */
  medicoId?: string | null
}

export interface AuthSession {
  token: string
  user: User
}

export type AdminUserStatus = 'active' | 'inactive' | 'blocked'

export interface AdminUser extends User {
  status: AdminUserStatus
  emailVerified: boolean
  twoFactorEnabled?: boolean
  createdAt: string
}

export interface Device {
  id: string
  deviceId: string
  name: string
  status: 'pending' | 'authorized' | 'revoked'
  userAgent: string | null
  lastSeenAt: string | null
  authorizedAt: string | null
  revokedAt: string | null
  createdAt: string | null
  updatedAt: string | null
}

export interface TwoFactorChallenge {
  requires2fa: true
  email: string
  message: string
  /** Somente em desenvolvimento, sem provedor de e-mail configurado. */
  devCode?: string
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

export type PacienteSexo = 'masculino' | 'feminino' | 'outro'

export interface Paciente {
  id: string
  userId: string
  nome: string
  cpf: string | null
  carteirinha?: string | null
  dataNascimento: string | null
  convenio: string | null
  telefone: string | null
  sexo?: PacienteSexo | null
  rne?: string | null
  passaporte?: string | null
  plano?: string | null
  email?: string | null
  celular?: string | null
  whatsapp?: string | null
  medicoId: string | null
  medicoNome?: string | null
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
  atrasoHospital: number
  atrasoConvenio: number
  liminar: number
  parcial: number
}

export type FiltroIndicador = 'atrasoHospital' | 'atrasoConvenio' | 'liminar' | 'parcial'

export interface RealizadasResumo {
  total: number
  realizadas: number
  faturadas: number
  pagas: number
  glosadas: number
  alertas: number
}

export interface ProcedimentoItem {
  nome: string
  particular: boolean
  lateralidade: string
  quantidade: number
}

export interface EquipamentoItem {
  equipamento: string
  observacoes: string
  quantidade: number
}

export interface SangueItem {
  item: string
  quantidade: number
}

export interface CaixaItem {
  caixa: string
  observacoes: string
  quantidade: number
}

export interface OpmeFormItem {
  item: string
  descricao: string | null
  quantidade: number
  fornecedor: string | null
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
  temOpme: boolean
  horaPrevista?: string | null
  duracao?: string | null
  bloco?: string | null
  tecnica?: string | null
  regiao?: string | null
  observacoesMedico?: string | null
  regime?: string | null
  diarias?: string | null
  procedencia?: string | null
  codigoAtendimento?: string | null
  acomodacao?: string | null
  classificacaoGestacional?: string | null
  idadeGestacional?: string | null
  alergicoLatex?: boolean | null
  necessidadesEspeciais?: boolean | null
  procedimentos?: ProcedimentoItem[]
  indicacaoClinica?: string | null
  equipamentos?: EquipamentoItem[]
  sangue?: SangueItem[]
  caixas?: CaixaItem[]
  rascunho?: boolean
  /** Datas de envio e vencimentos (ISO YYYY-MM-DD). */
  dataEntrada?: string | null
  vencimentoHospital?: string | null
  vencimentoConvenio?: string | null
  /** Indicadores da Visão Geral. */
  liminar?: boolean
  parcial?: boolean
  atrasoHospital?: boolean
  atrasoConvenio?: boolean
  diasAtrasoHospital?: number
  diasAtrasoConvenio?: number
}

export interface Sugestoes {
  hospitais: string[]
  procedimentos: string[]
  tecnicas: string[]
  regioes: string[]
  blocos: string[]
  materiais: string[]
  fornecedores: string[]
  convenios: string[]
  planos: string[]
  medicos: Array<{
    id: string
    nome: string
    crm: string | null
    uf: string | null
    especialidade: string | null
  }>
  status: SolicitacaoStatus[]
  statusOpcoes: Array<{ codigo: SolicitacaoStatus; rotulo: string }>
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
  pacienteId?: string | null
  pacienteNome?: string | null
  pacienteConvenio?: string | null
  medicoId?: string | null
  medicoNome?: string | null
  procedimento?: string | null
  dataPrevista?: string | null
  cirurgiaSolicitacao?: string | null
}

export interface OpmeItem {
  id: string
  userId: string
  cirurgiaId: string
  item: string
  descricao?: string | null
  fornecedor: string | null
  quantidade: number
  status: 'solicitado' | 'aprovado' | 'entregue'
  pacienteId?: string | null
  pacienteNome?: string | null
  procedimento?: string | null
}

export interface Agendamento {
  id: string
  userId: string
  cirurgiaId: string
  data: string
  sala: string | null
  status: 'agendado' | 'realizado' | 'cancelado'
  observacoes: string | null
  pacienteId?: string | null
  pacienteNome?: string | null
  pacienteConvenio?: string | null
  medicoId?: string | null
  medicoNome?: string | null
  procedimento?: string | null
  hospital?: string | null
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
  pacienteId?: string | null
  medicoId?: string | null
  pacienteNome?: string | null
  medicoNome?: string | null
  procedimento?: string | null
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
  medicoId: string | null
  medicoNome?: string | null
  data: string
  dataInicio: string
  dataFim: string
  dataInicioLabel?: string | null
  dataFimLabel?: string | null
  turno: 'manha' | 'tarde' | 'dia'
  motivo: string | null
  createdAt: string
  updatedAt: string
}

export type RelatorioTipo = 'cirurgias' | 'financeiro' | 'autorizacoes' | 'geral'

export interface RelatorioFiltros {
  tipo?: RelatorioTipo
  dataInicio?: string | null
  dataFim?: string | null
  medicoId?: string | null
  pacienteId?: string | null
}

export interface RelatorioCirurgia {
  numero: number
  pacienteNome: string
  pacienteCpf: string | null
  pacienteCarteirinha: string | null
  pacienteConvenio: string | null
  pacienteTelefone: string | null
  pacienteDataNascimento: string | null
  medicoNome: string
  medicoCrm: string
  medicoUf: string
  medicoEspecialidade: string
  procedimento: string
  hospital: string | null
  tipo: string
  solicitacao: string
  status: string
  etapa: string
  dataPrevista: string | null
  dataRealizacao: string | null
  guia: string | null
  validadeAut: string | null
  envio: string | null
  repasse: string | null
  temOpme: boolean
  cobranca: string
  motivo: string | null
  observacoes: string | null
  opmeItens: Array<{ item: string; quantidade: number; status: string; fornecedor: string | null }>
  autorizacoes: Array<{ convenio: string; guia: string | null; status: string; validade: string | null; observacoes: string | null }>
  agendamentos: Array<{ data: string | null; sala: string | null; status: string; observacoes: string | null }>
}

export interface RelatorioFinanceiroItem {
  data: string | null
  descricao: string
  tipo: string
  valor: number
  status: string
  categoria: string | null
  pacienteNome: string | null
  medicoNome: string | null
  procedimento: string | null
}

export interface RelatorioAutorizacaoItem {
  dataSolicitacao: string | null
  convenio: string
  guia: string | null
  status: string
  validade: string | null
  observacoes: string | null
  pacienteNome: string
  medicoNome: string
  procedimento: string
}

export interface RelatorioResumo {
  totalCirurgias: number
  porSolicitacao: Record<string, number>
  porCobranca: Record<string, number>
  totalOpme: number
  /** Campos financeiros só chegam para administradores. */
  totalFinanceiro?: number
  receitas?: number
  despesas?: number
  saldo?: number
  pendente?: number
  totalAutorizacoes: number
  autorizacoesPendentes: number
  autorizacoesAprovadas: number
  autorizacoesNegadas: number
}

export interface RelatorioDados {
  tipo: RelatorioTipo
  titulo: string
  geradoEm: string
  filtros: {
    tipo: RelatorioTipo
    dataInicio: string | null
    dataFim: string | null
    medicoId: string | null
    medicoNome: string | null
    pacienteId: string | null
    pacienteNome: string | null
  }
  resumo: RelatorioResumo
  cirurgias?: RelatorioCirurgia[]
  financeiro?: RelatorioFinanceiroItem[]
  autorizacoes?: RelatorioAutorizacaoItem[]
}

export interface RelatorioResumoSalvo {
  totalCirurgias?: number
  totalFinanceiro?: number
  receitas?: number
  despesas?: number
  saldo?: number
  pendente?: number
  totalAutorizacoes?: number
  totalOpme?: number
}

export interface RelatorioSalvo {
  id: string
  userId: string
  nome: string
  descricao: string | null
  tipo: RelatorioTipo
  filtros: Record<string, unknown>
  medicoId: string | null
  medicoNome: string | null
  pacienteId: string | null
  pacienteNome: string | null
  periodoInicio: string | null
  periodoFim: string | null
  resumo?: RelatorioResumoSalvo
  dados?: RelatorioDados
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
  cirurgiaId?: string | null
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
