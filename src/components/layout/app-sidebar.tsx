import { Link, useLocation } from 'react-router-dom'
import { LifeBuoy, LogOut, Settings, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '@/components/brand-logo'
import { navItems } from '@/lib/navigation'
import { useAuth } from '@/stores/auth'
import { cn } from '@/lib/utils'

type AppSidebarProps = {
  onNavigate?: () => void
}

// Financeiro é exclusivo do administrador; assistent também não acessa realizadas.
const ROLE_HREF_DENY: Record<string, string[]> = {
  admin: [],
  user: ['/financeiro'],
  assistent: ['/financeiro', '/realizadas'],
}

export function AppSidebar({ onNavigate }: AppSidebarProps) {
  const { pathname } = useLocation()
  const type = useAuth((state) => state.user?.type ?? 'user')
  const denied = ROLE_HREF_DENY[type] ?? []
  const visibleItems = navItems.filter((item) => !denied.includes(item.href))
  const isAdmin = type === 'admin'

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center border-b border-sidebar-border px-5">
        <BrandLogo variant="light" />
      </div>

      <nav aria-label="Menu principal" className="flex-1 overflow-y-auto px-3 py-5">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-sidebar-foreground/50">
          Módulos
        </p>
        <ul className="flex flex-col gap-0.5">
          {visibleItems.map(({ title, href, icon: Icon }) => {
            const isActive = pathname === href || pathname.startsWith(`${href}/`)
            return (
              <li key={href}>
                <Link
                  to={href}
                  onClick={onNavigate}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                      : 'hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
                  )}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-sidebar-primary"
                    />
                  )}
                  <Icon
                    className={cn(
                      'size-4.5 shrink-0',
                      isActive
                        ? 'text-sidebar-primary'
                        : 'text-sidebar-foreground/70 group-hover:text-sidebar-accent-foreground',
                    )}
                    aria-hidden="true"
                  />
                  {title}
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>

      {isAdmin && (
        <nav aria-label="Administração" className="px-3 pb-2">
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-widest text-sidebar-foreground/50">
            Administração
          </p>
          <Link
            to="/gestao"
            onClick={onNavigate}
            aria-current={pathname === '/gestao' ? 'page' : undefined}
            className={cn(
              'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
              pathname === '/gestao'
                ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                : 'hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground',
            )}
          >
            {pathname === '/gestao' && (
              <span
                aria-hidden="true"
                className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-sidebar-primary"
              />
            )}
            <ShieldCheck
              className={cn(
                'size-4.5 shrink-0',
                pathname === '/gestao'
                  ? 'text-sidebar-primary'
                  : 'text-sidebar-foreground/70 group-hover:text-sidebar-accent-foreground',
              )}
              aria-hidden="true"
            />
            Gestão de usuários
          </Link>
        </nav>
      )}

      <div className="border-t border-sidebar-border p-3">
        <ul className="flex flex-col gap-0.5">
          <li>
            <button
              type="button"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
            >
              <Settings className="size-4 text-sidebar-foreground/70" aria-hidden="true" />
              Configurações
            </button>
          </li>
          <li>
            <button
              type="button"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
            >
              <LifeBuoy className="size-4 text-sidebar-foreground/70" aria-hidden="true" />
              Suporte
            </button>
          </li>
          <li>
            <Link
              to="/login"
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground"
            >
              <LogOut className="size-4 text-sidebar-foreground/70" aria-hidden="true" />
              Sair
            </Link>
          </li>
        </ul>
      </div>
    </div>
  )
}
