import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, Loader2, Lock, Mail, MonitorSmartphone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormAlert } from '@/components/auth/form-alert'
import { api, ApiError, getDeviceId, getDeviceName } from '@/lib/api'
import { useAuth } from '@/stores/auth'

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

type LoginFormProps = {
  redirectTo: string
  notice?: { tone: 'error' | 'success'; message: string }
}

export function LoginForm({ redirectTo, notice }: LoginFormProps) {
  const navigate = useNavigate()
  const setSession = useAuth((state) => state.setSession)
  const [step, setStep] = useState<'credentials' | 'code' | 'pending'>('credentials')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [devCode, setDevCode] = useState<string | null>(null)
  const [pendingEmail, setPendingEmail] = useState('')
  const [pendingDevice, setPendingDevice] = useState<{ id: string; message: string } | null>(null)
  const [pendingRevoked, setPendingRevoked] = useState(false)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendInfo, setResendInfo] = useState<string | null>(null)

  function finishLogin(token: string, user: Parameters<typeof setSession>[0]['user']) {
    setSession({ token, user })
    if (!remember) {
      // Sessão somente nesta aba: o persist do zustand é limpo ao fechar.
      window.addEventListener('beforeunload', () => useAuth.persist.clearStorage(), { once: true })
    }
    navigate(redirectTo, { replace: true })
  }

  async function requestCode(targetEmail: string) {
    const deviceId = getDeviceId()
    const deviceName = getDeviceName()
    try {
      const result = await api.auth.login({ email: targetEmail, password, deviceId, deviceName })
      if ('requires2fa' in result) {
        setPendingEmail(result.email)
        setInfo(result.message || 'Enviamos um código de 6 dígitos para o seu e-mail.')
        setDevCode(result.devCode ?? null)
        setCode('')
        setStep('code')
        return
      }
      finishLogin(result.token, result.user)
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true)
        setError('Confirme seu e-mail para entrar. Você pode pedir um novo link abaixo.')
      } else {
        setError(cause instanceof Error ? cause.message : 'Falha no login. Tente novamente.')
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setResendInfo(null)
    setNeedsVerification(false)

    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail || !password) {
      setError('Informe seu e-mail e sua senha para entrar.')
      return
    }
    if (!isValidEmail(normalizedEmail)) {
      setError('Informe um endereço de e-mail válido.')
      return
    }

    setIsSubmitting(true)
    try {
      await requestCode(normalizedEmail)
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleVerifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    const cleanCode = code.replace(/\D/g, '')
    if (cleanCode.length !== 6) {
      setError('Informe o código de 6 dígitos enviado para o seu e-mail.')
      return
    }
    setIsSubmitting(true)
    try {
      const deviceId = getDeviceId()
      const session = await api.auth.login2fa({
        email: pendingEmail,
        code: cleanCode,
        deviceId,
        deviceName: getDeviceName(),
      })
      finishLogin(session.token, session.user)
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'DEVICE_PENDING') {
        setPendingRevoked(false)
        setPendingDevice({
          id: String(cause.details?.['deviceId'] ?? getDeviceId()),
          message: cause.message,
        })
        setStep('pending')
      } else if (cause instanceof ApiError && cause.code === 'DEVICE_REVOKED') {
        setPendingRevoked(true)
        setPendingDevice({ id: getDeviceId(), message: cause.message })
        setStep('pending')
      } else if (cause instanceof ApiError && cause.code === 'TWO_FACTOR_EXPIRED') {
        setError(cause.message)
      } else {
        setError(cause instanceof Error ? cause.message : 'Não foi possível validar o código.')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResendCode() {
    setError(null)
    setIsSubmitting(true)
    try {
      await requestCode(pendingEmail || email.trim().toLowerCase())
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleResend() {
    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) {
      setResendInfo('Informe o e-mail da conta para reenviar a confirmação.')
      return
    }
    setResending(true)
    setResendInfo(null)
    try {
      const result = await api.auth.resendVerification(normalizedEmail)
      setResendInfo(result.message)
    } catch (cause) {
      setResendInfo(cause instanceof Error ? cause.message : 'Não foi possível reenviar agora.')
    } finally {
      setResending(false)
    }
  }

  const recoveryHref = email.trim()
    ? `/recuperar-senha?email=${encodeURIComponent(email.trim())}`
    : '/recuperar-senha'

  if (step === 'code') {
    return (
      <form onSubmit={handleVerifyCode} className="flex flex-col gap-5" noValidate>
        <div className="flex items-center gap-3 rounded-xl border bg-secondary/40 p-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-primary">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <div className="text-sm">
            <p className="font-medium text-primary">Verificação em duas etapas</p>
            <p className="text-muted-foreground">
              Digite o código de 6 dígitos enviado para <strong>{pendingEmail}</strong>.
            </p>
          </div>
        </div>
        {info && !error && <FormAlert tone="info">{info}</FormAlert>}
        {devCode && import.meta.env.DEV && (
          <FormAlert tone="info">
            Ambiente de testes — código: <strong className="tracking-widest">{devCode}</strong>
          </FormAlert>
        )}
        {error && <FormAlert tone="error">{error}</FormAlert>}
        <div className="flex flex-col gap-2">
          <Label htmlFor="code">Código de acesso</Label>
          <Input
            id="code"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            className="h-12 bg-card text-center text-xl font-semibold tracking-[0.5em]"
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            aria-invalid={Boolean(error) || undefined}
            required
            autoFocus
          />
        </div>
        <Button type="submit" className="h-11 w-full text-sm" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
          {isSubmitting ? 'Validando...' : 'Entrar'}
        </Button>
        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            className="font-medium text-muted-foreground hover:underline"
            onClick={() => {
              setStep('credentials')
              setError(null)
              setInfo(null)
              setDevCode(null)
              setCode('')
            }}
          >
            Voltar
          </button>
          <button
            type="button"
            className="font-medium text-success hover:underline disabled:opacity-60"
            disabled={isSubmitting}
            onClick={() => void handleResendCode()}
          >
            Reenviar código
          </button>
        </div>
      </form>
    )
  }

  if (step === 'pending') {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-card text-amber-600">
            <MonitorSmartphone className="size-5" aria-hidden="true" />
          </span>
          <div className="text-sm">
            <p className="font-medium text-primary">
              {pendingRevoked ? 'Computador bloqueado' : 'Computador aguardando autorização'}
            </p>
            <p className="text-muted-foreground">
              {pendingDevice?.message ??
                'Este computador ainda não foi autorizado pelo administrador. Assim que for liberado, entre novamente.'}
            </p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Por segurança, somente computadores do escritório e computadores autorizados pelo administrador podem acessar
          a plataforma. Peça ao administrador para liberar este dispositivo em <strong>Gestão de usuários</strong>.
        </p>
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            className="h-11 w-full text-sm"
            disabled={isSubmitting}
            onClick={() => {
              setError(null)
              setStep('code')
              if (password) void handleResendCode()
            }}
          >
            {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
            Já foi autorizado — pedir novo código
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full text-sm"
            onClick={() => {
              setStep('credentials')
              setPendingDevice(null)
              setPendingRevoked(false)
              setError(null)
              setInfo(null)
              setDevCode(null)
              setCode('')
            }}
          >
            Voltar para o início
          </Button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {notice && !error && <FormAlert tone={notice.tone}>{notice.message}</FormAlert>}
      {error && <FormAlert tone="error">{error}</FormAlert>}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">E-mail</Label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="seu@email.com.br"
            className="h-11 bg-card pl-9"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(error) || undefined}
            required
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <Label htmlFor="password">Senha</Label>
          <Link
            to={recoveryHref}
            className="text-xs font-medium text-success hover:underline"
          >
            Esqueci minha senha
          </Link>
        </div>
        <div className="relative">
          <Lock
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Digite sua senha"
            className="h-11 bg-card px-9"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(error) || undefined}
            required
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
            aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Checkbox
          id="remember"
          name="remember"
          checked={remember}
          onCheckedChange={(checked) => setRemember(checked === true)}
        />
        <Label htmlFor="remember" className="font-normal text-muted-foreground">
          Manter conectado neste dispositivo
        </Label>
      </div>

      {needsVerification && (
        <div className="flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full text-sm"
            disabled={resending}
            onClick={handleResend}
          >
            {resending ? 'Reenviando…' : 'Reenviar link de confirmação'}
          </Button>
          {resendInfo && <FormAlert tone="info">{resendInfo}</FormAlert>}
        </div>
      )}

      <Button type="submit" className="h-11 w-full text-sm" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? 'Entrando...' : 'Entrar'}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        O acesso é protegido por verificação em duas etapas e autorização do computador.
      </p>
    </form>
  )
}
