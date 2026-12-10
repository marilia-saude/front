'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { X } from 'lucide-react'
import { AppHeader } from '@/components/layout/app-header'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { createClient } from '@/lib/supabase/client'
import {
  clearSessionPreference,
  isExpiredTemporarySession,
} from '@/lib/supabase/session-preference'

type AppShellProps = {
  children: ReactNode
  userEmail: string
}

export function AppShell({ children, userEmail }: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const router = useRouter()

  useEffect(() => {
    if (!isExpiredTemporarySession()) return
    createClient()
      .auth.signOut()
      .finally(() => {
        clearSessionPreference()
        router.replace('/login')
        router.refresh()
      })
  }, [router])

  return (
    <div className="min-h-svh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <AppSidebar />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button
            type="button"
            className="absolute inset-0 bg-primary/50"
            aria-label="Fechar menu"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative h-full w-64 shadow-xl">
            <AppSidebar onNavigate={() => setMobileOpen(false)} />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 flex size-8 items-center justify-center rounded-md text-sidebar-foreground hover:bg-sidebar-accent"
              aria-label="Fechar menu"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-h-svh flex-col lg:pl-64">
        <AppHeader userEmail={userEmail} onOpenMenu={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  )
}
