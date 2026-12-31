import { useEffect, type ReactNode } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from '@/components/layout/app-shell'
import { useAuth } from '@/stores/auth'
import { api, ApiError } from '@/lib/api'
import type { UserType } from '@/lib/types'
import { LoginPage } from '@/pages/Login'
import { RecuperarSenhaPage } from '@/pages/RecuperarSenha'
import { RedefinirSenhaPage } from '@/pages/RedefinirSenha'
import { ValidateEmailPage } from '@/pages/ValidateEmail'
import { VisaoGeralPage } from '@/pages/VisaoGeral'
import { MedicosPage } from '@/pages/Medicos'
import { PacientesPage } from '@/pages/Pacientes'
import { CirurgiasPage } from '@/pages/Cirurgias'
import { SolicitacaoCirurgiaPage } from '@/pages/SolicitacaoCirurgia'
import { AutorizacoesPage } from '@/pages/Autorizacoes'
import { OpmePage } from '@/pages/Opme'
import { AgendaPage } from '@/pages/Agenda'
import { RelatoriosPage } from '@/pages/Relatorios'
import { FinanceiroPage } from '@/pages/Financeiro'
import { RealizadasPage } from '@/pages/Realizadas'
import { GestaoPage } from '@/pages/Gestao'
import { NotFoundPage } from '@/pages/NotFound'

function SessionBootstrap({ children }: { children: ReactNode }) {
  const token = useAuth((state) => state.token)
  const updateUser = useAuth((state) => state.updateUser)
  const logout = useAuth((state) => state.logout)

  useEffect(() => {
    if (!token) return
    api.users
      .me()
      .then(updateUser)
      .catch((error: unknown) => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) logout()
      })
  }, [token, updateUser, logout])

  return <>{children}</>
}

function RequireAuth() {
  const token = useAuth((state) => state.token)
  const location = useLocation()
  if (!token) {
    const redirect = `${location.pathname}${location.search}`
    return <Navigate to={`/login?redirecionar=${encodeURIComponent(redirect)}`} replace />
  }
  return <Outlet />
}

// Controle de rota por papel (espelha a API: assistent não acessa financeiro/realizadas;
// médico só acessa Visão Geral, Cirurgias, Pacientes e Agenda).
function RequireRole({ roles }: { roles: UserType[] }) {
  const type = useAuth((state) => state.user?.type ?? 'user')
  if (!roles.includes(type)) return <Navigate to="/visao-geral" replace />
  return <Outlet />
}

function Painel() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}

export function App() {
  return (
    <SessionBootstrap>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/recuperar-senha" element={<RecuperarSenhaPage />} />
        <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
        <Route path="/validate" element={<ValidateEmailPage />} />

        <Route element={<RequireAuth />}>
          <Route element={<Painel />}>
            <Route path="/" element={<Navigate to="/visao-geral" replace />} />
            <Route path="/visao-geral" element={<VisaoGeralPage />} />
            <Route path="/pacientes" element={<PacientesPage />} />
            <Route path="/cirurgias" element={<CirurgiasPage />} />
            <Route path="/cirurgias/nova" element={<SolicitacaoCirurgiaPage />} />
            <Route path="/cirurgias/:cirurgiaId/editar" element={<SolicitacaoCirurgiaPage />} />
            <Route path="/agenda" element={<AgendaPage />} />
            <Route element={<RequireRole roles={['admin', 'user', 'assistent']} />}>
              <Route path="/medicos" element={<MedicosPage />} />
              <Route path="/autorizacoes" element={<AutorizacoesPage />} />
              <Route path="/opme" element={<OpmePage />} />
            </Route>
            <Route element={<RequireRole roles={['admin', 'user']} />}>
              <Route path="/relatorios" element={<RelatoriosPage />} />
            </Route>
            <Route element={<RequireRole roles={['admin', 'user']} />}>
              <Route path="/realizadas" element={<RealizadasPage />} />
            </Route>
            <Route element={<RequireRole roles={['admin']} />}>
              <Route path="/financeiro" element={<FinanceiroPage />} />
              <Route path="/gestao" element={<GestaoPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </SessionBootstrap>
  )
}
