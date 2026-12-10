'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Bell, Loader2, LogOut, Menu, Search, UserRound } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { navItems } from '@/lib/navigation'
import { createClient } from '@/lib/supabase/client'
import { clearSessionPreference } from '@/lib/supabase/session-preference'

type AppHeaderProps = {
  userEmail: string
  onOpenMenu: () => void
}

export function AppHeader({ userEmail, onOpenMenu }: AppHeaderProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await createClient().auth.signOut()
    } finally {
      clearSessionPreference()
      router.replace('/login?aviso=sessao-encerrada')
      router.refresh()
    }
  }
  const current = navItems.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  )

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b bg-card/90 px-4 backdrop-blur md:px-8">
      <Button
        variant="ghost"
        size="icon"
        className="lg:hidden"
        onClick={onOpenMenu}
        aria-label="Abrir menu"
      >
        <Menu />
      </Button>

      <div className="hidden min-w-0 sm:block">
        <p className="text-xs text-muted-foreground">MM Gestão Médica</p>
        <p className="truncate text-sm font-semibold text-primary">
          {current?.title ?? 'Painel'}
        </p>
      </div>

      <div className="ml-auto flex items-center gap-2 md:gap-3">
        <div className="relative hidden md:block">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Buscar no sistema"
            placeholder="Buscar pacientes, médicos, cirurgias..."
            className="h-9 w-72 bg-background pl-9 lg:w-80"
          />
        </div>

        <Button variant="ghost" size="icon" aria-label="Notificações">
          <Bell />
        </Button>

        <div className="flex items-center gap-3 border-l pl-3">
          <span className="flex size-9 items-center justify-center rounded-full bg-secondary text-primary">
            <UserRound className="size-4" aria-hidden="true" />
          </span>
          <div className="hidden min-w-0 max-w-48 leading-tight lg:block">
            <p className="truncate text-sm font-medium" title={userEmail}>
              {userEmail}
            </p>
            <p className="text-xs text-muted-foreground">Sessão ativa</p>
          </div>
          <AlertDialog
            open={confirmOpen}
            onOpenChange={(open) => {
              if (!signingOut) setConfirmOpen(open)
            }}
          >
            <AlertDialogTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  aria-label="Sair do sistema"
                  className="gap-2"
                />
              }
            >
              <LogOut aria-hidden="true" />
              <span className="hidden sm:inline">Sair</span>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Deseja sair do sistema?</AlertDialogTitle>
                <AlertDialogDescription>
                  Sua sessão será encerrada neste dispositivo. Para voltar ao
                  painel, será necessário entrar novamente com seu e-mail e
                  senha.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={signingOut}>
                  Cancelar
                </AlertDialogCancel>
                <Button
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="gap-2"
                >
                  {signingOut ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut aria-hidden="true" />
                  )}
                  {signingOut ? 'Saindo...' : 'Sim, sair'}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>
    </header>
  )
}
