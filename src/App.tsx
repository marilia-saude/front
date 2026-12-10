import { lazy, Suspense, useEffect } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppShell } from '@/components/AppShell'
import { useAuth } from '@/stores/auth'
import { usePrivacy } from '@/stores/privacy'
import { api, ApiError } from '@/lib/api'
import { Login } from '@/pages/Login'
import { Register } from '@/pages/Register'
import { ForgotPassword } from '@/pages/ForgotPassword'
import { ResetPassword } from '@/pages/ResetPassword'
import { ValidateEmail } from '@/pages/ValidateEmail'

// MM Gestão Médica — módulos do secretariado (padrão de arquitetura Kalisto:
// lazy + Suspense + QueryClient + RequireAuth + AppShell).
const VisaoGeral = lazy(() => import('@/pages/mm/VisaoGeral').then((m) => ({ default: m.VisaoGeral })))
const Medicos = lazy(() => import('@/pages/mm/Medicos').then((m) => ({ default: m.Medicos })))
const Pacientes = lazy(() => import('@/pages/mm/Pacientes').then((m) => ({ default: m.Pacientes })))
const Cirurgias = lazy(() => import('@/pages/mm/Cirurgias').then((m) => ({ default: m.Cirurgias })))
const Autorizacoes = lazy(() => import('@/pages/mm/Autorizacoes').then((m) => ({ default: m.Autorizacoes })))
const Opme = lazy(() => import('@/pages/mm/Opme').then((m) => ({ default: m.Opme })))
const Agenda = lazy(() => import('@/pages/mm/Agenda').then((m) => ({ default: m.Agenda })))
const Relatorios = lazy(() => import('@/pages/mm/Relatorios').then((m) => ({ default: m.Relatorios })))
const Financeiro = lazy(() => import('@/pages/mm/Financeiro').then((m) => ({ default: m.Financeiro })))

const Plans = lazy(() => import('@/pages/Plans').then((module) => ({ default: module.Plans })))
const Export = lazy(() => import('@/pages/Export').then((module) => ({ default: module.Export })))
const Admin = lazy(() => import('@/pages/Admin').then((module) => ({ default: module.Admin })))
const Settings = lazy(() => import('@/pages/Settings').then((module) => ({ default: module.Settings })))
const NotFound = lazy(() => import('@/pages/NotFound').then((module) => ({ default: module.NotFound })))
const Subscribe = lazy(() => import('@/pages/Subscribe').then((module) => ({ default: module.Subscribe })))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false },
  },
})

function PageLoader() {
  return (
    <div className="grid min-h-[50vh] place-items-center">
      <div className="flex items-center gap-2 text-sm text-ink-500">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
        Carregando…
      </div>
    </div>
  )
}

function SessionBootstrap() {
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

  return null
}

function RequireAuth() {
  const token = useAuth((state) => state.token)
  if (!token) return <Navigate to="/login" replace />
  return <Outlet />
}

function RequireAdmin() {
  const user = useAuth((state) => state.user)
  if ((user?.type ?? user?.role) !== 'admin') return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  usePrivacy((state) => state.hidden)

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SessionBootstrap />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Register />} />
            <Route path="/esqueci-senha" element={<ForgotPassword />} />
            <Route path="/redefinir-senha" element={<ResetPassword />} />
            <Route path="/validate" element={<ValidateEmail />} />
            <Route path="/assinar" element={<Subscribe />} />

            <Route element={<RequireAuth />}>
              <Route element={<AppShell />}>
                <Route index element={<VisaoGeral />} />
                <Route path="medicos" element={<Medicos />} />
                <Route path="pacientes" element={<Pacientes />} />
                <Route path="cirurgias" element={<Cirurgias />} />
                <Route path="autorizacoes" element={<Autorizacoes />} />
                <Route path="opme" element={<Opme />} />
                <Route path="agenda" element={<Agenda />} />
                <Route path="relatorios" element={<Relatorios />} />
                <Route path="financeiro" element={<Financeiro />} />
                <Route path="planos" element={<Plans />} />
                <Route path="exportar" element={<Export />} />
                <Route path="configuracoes" element={<Settings />} />
                <Route element={<RequireAdmin />}>
                  <Route path="gestao" element={<Admin />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="bottom-right" richColors closeButton />
    </QueryClientProvider>
  )
}
