'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowLeft, Loader2, Mail } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormAlert } from '@/components/auth/form-alert'
import { createClient } from '@/lib/supabase/client'
import { isSupabaseConfigured } from '@/lib/supabase/config'
import { getAuthErrorMessage, isValidEmail } from '@/lib/supabase/auth-messages'

export function ForgotPasswordForm({ initialEmail = '' }: { initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const configured = isSupabaseConfigured()

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    const normalizedEmail = email.trim().toLowerCase()
    if (!normalizedEmail) {
      setError('Informe o e-mail cadastrado para receber o link de recuperação.')
      return
    }
    if (!isValidEmail(normalizedEmail)) {
      setError('Informe um endereço de e-mail válido.')
      return
    }

    setIsSubmitting(true)
    const supabase = createClient()
    const callbackUrl = new URL('/auth/callback', window.location.origin)
    callbackUrl.searchParams.set('next', '/redefinir-senha')
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: callbackUrl.toString(),
    })
    setIsSubmitting(false)

    if (resetError) {
      setError(getAuthErrorMessage(resetError, 'recuperacao'))
      return
    }
    setSentTo(normalizedEmail)
  }

  if (sentTo) {
    return (
      <div className="flex flex-col gap-5">
        <FormAlert tone="success">
          <p>
            Se <strong className="font-semibold">{sentTo}</strong> estiver cadastrado no MM
            Gestão Médica, você receberá em instantes um link para criar uma nova senha.
          </p>
          <p className="mt-2 text-muted-foreground">
            Abra o link neste mesmo navegador. Não recebeu? Verifique a caixa de spam ou
            confira se o e-mail está correto.
          </p>
        </FormAlert>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full text-sm"
          onClick={() => setSentTo(null)}
        >
          Enviar para outro e-mail
        </Button>
        <BackToLogin />
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {error && <FormAlert tone="error">{error}</FormAlert>}

      <div className="flex flex-col gap-2">
        <Label htmlFor="email">E-mail cadastrado</Label>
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

      <Button
        type="submit"
        className="h-11 w-full text-sm"
        disabled={isSubmitting || !configured}
      >
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? 'Enviando...' : 'Enviar link de recuperação'}
      </Button>

      <BackToLogin />
    </form>
  )
}

function BackToLogin() {
  return (
    <Link
      href="/login"
      className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-primary"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Voltar para o login
    </Link>
  )
}
