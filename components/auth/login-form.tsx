'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormAlert } from '@/components/auth/form-alert'
import { createClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getAuthErrorMessage, isValidEmail } from '@/lib/supabase/auth-messages'
import { markBrowserSession } from '@/lib/supabase/session-preference'

type LoginFormProps = {
  redirectTo: string
  notice?: { tone: 'error' | 'success'; message: string }
}

export function LoginForm({ redirectTo, notice }: LoginFormProps) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const configured = isSupabaseConfigured()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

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
    const supabase = createClient()
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    })

    if (signInError) {
      setError(getAuthErrorMessage(signInError, 'login'))
      setIsSubmitting(false)
      return
    }

    markBrowserSession(remember)
    router.replace(redirectTo)
    router.refresh()
  }

  const recoveryHref = email.trim()
    ? `/recuperar-senha?email=${encodeURIComponent(email.trim())}`
    : '/recuperar-senha'

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {!configured && (
        <FormAlert tone="error">
          A conexão com o Supabase ainda não foi configurada. Defina as variáveis
          NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY.
        </FormAlert>
      )}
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
            href={recoveryHref}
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

      <Button
        type="submit"
        className="h-11 w-full text-sm"
        disabled={isSubmitting || !configured}
      >
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? 'Entrando...' : 'Entrar'}
      </Button>
    </form>
  )
}
