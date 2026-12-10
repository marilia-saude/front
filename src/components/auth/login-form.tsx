import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormAlert } from '@/components/auth/form-alert'
import { api, ApiError } from '@/lib/api'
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
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [needsVerification, setNeedsVerification] = useState(false)
  const [resending, setResending] = useState(false)
  const [resendInfo, setResendInfo] = useState<string | null>(null)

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
      const session = await api.auth.login({ email: normalizedEmail, password })
      setSession(session)
      if (!remember) {
        // Sessão somente nesta aba: o persist do zustand é limpo ao fechar.
        window.addEventListener('beforeunload', () => useAuth.persist.clearStorage(), { once: true })
      }
      navigate(redirectTo, { replace: true })
    } catch (cause) {
      if (cause instanceof ApiError && cause.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true)
        setError('Confirme seu e-mail para entrar. Você pode pedir um novo link abaixo.')
      } else {
        setError(cause instanceof Error ? cause.message : 'Falha no login. Tente novamente.')
      }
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
    </form>
  )
}
