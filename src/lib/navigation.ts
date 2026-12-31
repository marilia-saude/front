import {
  BadgeCheck,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  LayoutDashboard,
  Scissors,
  Stethoscope,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

export type NavItem = {
  title: string
  href: string
  icon: LucideIcon
  description: string
}

export const navItems: NavItem[] = [
  {
    title: 'Visão Geral',
    href: '/visao-geral',
    icon: LayoutDashboard,
    description: 'Resumo das atividades do secretariado.',
  },
  {
    title: 'Médicos',
    href: '/medicos',
    icon: Stethoscope,
    description: 'Cadastro e gestão do corpo clínico atendido.',
  },
  {
    title: 'Pacientes',
    href: '/pacientes',
    icon: Users,
    description: 'Cadastro de pacientes, convênios e histórico.',
  },
  {
    title: 'Cirurgias',
    href: '/cirurgias',
    icon: Scissors,
    description: 'Solicitações: do pedido à autorização e agendamento.',
  },
  {
    title: 'Realizadas',
    href: '/realizadas',
    icon: BadgeCheck,
    description: 'Pós-operatório: realizadas, faturamento e cobrança.',
  },
  {
    title: 'Autorizações',
    href: '/autorizacoes',
    icon: ClipboardCheck,
    description: 'Solicitações e retornos de autorizações dos convênios.',
  },
  {
    title: 'Agenda',
    href: '/agenda',
    icon: CalendarDays,
    description: 'Agenda de consultas, cirurgias e compromissos.',
  },
  {
    title: 'Relatórios',
    href: '/relatorios',
    icon: BarChart3,
    description: 'Indicadores e relatórios gerenciais.',
  },
  {
    title: 'Financeiro',
    href: '/financeiro',
    icon: Wallet,
    description: 'Honorários, repasses e controle financeiro.',
  },
]

// Menu por papel (espelha a API): o médico só acessa os próprios processos.
export const ROLE_HREF_DENY: Record<string, string[]> = {
  admin: [],
  user: ['/financeiro'],
  assistent: ['/financeiro', '/realizadas', '/relatorios'],
  medico: ['/medicos', '/realizadas', '/autorizacoes', '/opme', '/relatorios', '/financeiro'],
}

export function navItemsFor(type: string | undefined | null): NavItem[] {
  const denied = ROLE_HREF_DENY[type ?? 'user'] ?? []
  return navItems.filter((item) => !denied.includes(item.href))
}
