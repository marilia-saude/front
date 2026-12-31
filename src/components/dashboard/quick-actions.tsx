import { Link } from 'react-router-dom'
import { CalendarPlus, ClipboardPlus, UserPlus, Scissors } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/stores/auth'

const actions = [
  { label: 'Novo paciente', href: '/pacientes', icon: UserPlus },
  { label: 'Nova cirurgia', href: '/cirurgias', icon: Scissors },
  { label: 'Solicitar autorização', href: '/autorizacoes', icon: ClipboardPlus },
  { label: 'Novo compromisso', href: '/agenda', icon: CalendarPlus },
]

export function QuickActions() {
  const role = useAuth((state) => state.user?.type ?? 'user')
  const visible = role === 'medico' ? actions.filter((a) => a.href === '/cirurgias') : actions
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-primary">Ações rápidas</CardTitle>
        <CardDescription>Atalhos para as tarefas mais frequentes.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3">
        {visible.map(({ label, href, icon: Icon }) => (
          <Link
            key={label}
            to={href}
            className="group flex flex-col gap-3 rounded-lg border bg-background p-4 transition-colors hover:border-success/50 hover:bg-accent"
          >
            <Icon
              className="size-5 text-primary group-hover:text-accent-foreground"
              aria-hidden="true"
            />
            <span className="text-sm font-medium">{label}</span>
          </Link>
        ))}
      </CardContent>
    </Card>
  )
}
