import type { ReactNode } from 'react'
import { CalendarCheck2, ClipboardCheck, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'

const highlights = [
  {
    icon: CalendarCheck2,
    title: 'Agenda e cirurgias integradas',
    text: 'Acompanhe cada procedimento do agendamento ao pós-operatório.',
  },
  {
    icon: ClipboardCheck,
    title: 'Autorizações e OPME',
    text: 'Controle de solicitações junto aos convênios e materiais especiais.',
  },
  {
    icon: ShieldCheck,
    title: 'Segurança dos dados',
    text: 'Acesso autenticado e permissões por perfil em cada informação.',
  },
]

type AuthLayoutProps = {
  title: string
  description: string
  children: ReactNode
}

export function AuthLayout({ title, description, children }: AuthLayoutProps) {
  return (
    <main className="grid min-h-svh lg:grid-cols-[1.1fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-sidebar p-12 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-40 -top-40 size-[32rem] rounded-full bg-success/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-48 -left-24 size-[28rem] rounded-full bg-white/5 blur-3xl"
        />

        <BrandLogo variant="light" className="relative" />

        <div className="relative max-w-lg">
          <p className="mb-4 text-sm font-medium uppercase tracking-widest text-sidebar-primary">
            Gestão de secretariado médico
          </p>
          <h1 className="text-pretty text-4xl font-semibold leading-tight tracking-tight">
            Organização e precisão em cada etapa do cuidado cirúrgico.
          </h1>
          <ul className="mt-10 flex flex-col gap-6">
            {highlights.map(({ icon: Icon, title: itemTitle, text }) => (
              <li key={itemTitle} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/10 text-sidebar-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-medium">{itemTitle}</p>
                  <p className="mt-1 text-sm leading-relaxed text-sidebar-foreground/75">
                    {text}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-sidebar-foreground/60">
          © {new Date().getFullYear()} MM Gestão Médica. Todos os direitos reservados.
        </p>
      </section>

      <section className="flex items-center justify-center bg-background px-6 py-12">
        <div className="w-full max-w-sm">
          <BrandLogo className="mb-10 lg:hidden" />
          <div className="mb-8">
            <h2 className="text-balance text-2xl font-semibold tracking-tight text-primary">
              {title}
            </h2>
            <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">
              {description}
            </p>
          </div>
          {children}
        </div>
      </section>
    </main>
  )
}
