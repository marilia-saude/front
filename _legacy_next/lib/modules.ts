export type ModuleConfig = {
  title: string
  description: string
  actionLabel: string
  searchPlaceholder: string
  filters: string[]
  columns: string[]
  emptyTitle: string
  emptyDescription: string
}

export const modules = {
  medicos: {
    title: 'Médicos',
    description: 'Cadastro e gestão do corpo clínico atendido pelo secretariado.',
    actionLabel: 'Novo médico',
    searchPlaceholder: 'Buscar por nome, CRM ou especialidade',
    filters: ['Especialidade', 'Status'],
    columns: ['Nome', 'CRM', 'Especialidade', 'Contato', 'Status'],
    emptyTitle: 'Nenhum médico cadastrado',
    emptyDescription: 'Cadastre os médicos atendidos para vinculá-los a pacientes e cirurgias.',
  },
  pacientes: {
    title: 'Pacientes',
    description: 'Cadastro de pacientes, convênios e histórico de atendimentos.',
    actionLabel: 'Novo paciente',
    searchPlaceholder: 'Buscar por nome, CPF ou carteirinha',
    filters: ['Convênio', 'Médico responsável'],
    columns: ['Nome', 'CPF', 'Convênio', 'Médico', 'Último atendimento'],
    emptyTitle: 'Nenhum paciente cadastrado',
    emptyDescription: 'Os pacientes cadastrados aparecerão nesta lista.',
  },
  cirurgias: {
    title: 'Cirurgias',
    description: 'Acompanhamento de cirurgias do agendamento ao pós-operatório.',
    actionLabel: 'Nova cirurgia',
    searchPlaceholder: 'Buscar por paciente, procedimento ou hospital',
    filters: ['Etapa', 'Médico', 'Hospital', 'Período'],
    columns: ['Paciente', 'Procedimento', 'Médico', 'Hospital', 'Data', 'Etapa'],
    emptyTitle: 'Nenhuma cirurgia registrada',
    emptyDescription: 'Registre uma cirurgia para acompanhar autorização, OPME e agendamento.',
  },
  autorizacoes: {
    title: 'Autorizações',
    description: 'Solicitações de autorização e retornos dos convênios.',
    actionLabel: 'Nova solicitação',
    searchPlaceholder: 'Buscar por paciente, guia ou convênio',
    filters: ['Convênio', 'Status', 'Período'],
    columns: ['Guia', 'Paciente', 'Convênio', 'Procedimento', 'Enviada em', 'Status'],
    emptyTitle: 'Nenhuma autorização registrada',
    emptyDescription: 'As solicitações enviadas aos convênios serão acompanhadas aqui.',
  },
  opme: {
    title: 'OPME',
    description: 'Órteses, próteses e materiais especiais vinculados aos procedimentos.',
    actionLabel: 'Novo pedido de OPME',
    searchPlaceholder: 'Buscar por material, fornecedor ou cirurgia',
    filters: ['Fornecedor', 'Status'],
    columns: ['Material', 'Cirurgia', 'Fornecedor', 'Quantidade', 'Status'],
    emptyTitle: 'Nenhum pedido de OPME',
    emptyDescription: 'Os materiais especiais solicitados para cirurgias aparecerão aqui.',
  },
  agenda: {
    title: 'Agenda',
    description: 'Consultas, cirurgias e compromissos dos médicos atendidos.',
    actionLabel: 'Novo compromisso',
    searchPlaceholder: 'Buscar compromissos',
    filters: ['Médico', 'Tipo', 'Período'],
    columns: ['Data', 'Horário', 'Tipo', 'Paciente', 'Médico', 'Local'],
    emptyTitle: 'Nenhum compromisso agendado',
    emptyDescription: 'Os compromissos registrados serão exibidos nesta agenda.',
  },
  relatorios: {
    title: 'Relatórios',
    description: 'Indicadores e relatórios gerenciais do secretariado.',
    actionLabel: 'Gerar relatório',
    searchPlaceholder: 'Buscar relatórios',
    filters: ['Categoria', 'Período'],
    columns: ['Relatório', 'Categoria', 'Período', 'Gerado em', 'Formato'],
    emptyTitle: 'Nenhum relatório gerado',
    emptyDescription: 'Os relatórios gerados ficarão disponíveis para consulta e download.',
  },
  financeiro: {
    title: 'Financeiro',
    description: 'Honorários, repasses e controle financeiro dos procedimentos.',
    actionLabel: 'Novo lançamento',
    searchPlaceholder: 'Buscar lançamentos',
    filters: ['Tipo', 'Médico', 'Status', 'Período'],
    columns: ['Data', 'Descrição', 'Médico', 'Tipo', 'Valor', 'Status'],
    emptyTitle: 'Nenhum lançamento financeiro',
    emptyDescription: 'Honorários, repasses e pagamentos registrados aparecerão aqui.',
  },
} satisfies Record<string, ModuleConfig>

export type ModuleKey = keyof typeof modules
