'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Loader2, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormAlert } from '@/components/auth/form-alert'
import { createClient } from '@/lib/supabase/client'
import { getAuthErrorMessage, MIN_PASSWORD_LENGTH } from '@/lib/supabase/auth-messages'
import { clearSessionPreference } from '@/lib/supabase/session-preference'

export function ResetPasswordForm({ email }: { email: string }) {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`A nova senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`)
      return
    }
    if (password !== confirmation) {
      setError('As senhas digitadas não coincidem.')
      return
    }

    setIsSubmitting(true)
    const supabase = createClient()
    const { error: updateError } = await supabase.auth.updateUser({ password })

    if (updateError) {
      setError(getAuthErrorMessage(updateError, 'nova-senha'))
      setIsSubmitting(false)
      return
    }

    await supabase.auth.signOut()
    clearSessionPreference()
    router.replace('/login?aviso=senha-atualizada')
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      <p className="text-sm text-muted-foreground">
        Conta: <span className="font-medium text-foreground">{email}</span>
      </p>

      {error && <FormAlert tone="error">{error}</FormAlert>}

      <PasswordField
        id="password"
        label="Nova senha"
        value={password}
        onChange={setPassword}
        visible={showPassword}
        invalid={Boolean(error)}
        describedBy="password-hint"
      />
      <p id="password-hint" className="-mt-3 text-xs leading-relaxed text-muted-foreground">
        Mínimo de {MIN_PASSWORD_LENGTH} caracteres. Combine letras, números e símbolos.
      </p>

      <PasswordField
        id="password-confirmation"
        label="Confirmar nova senha"
        value={confirmation}
        onChange={setConfirmation}
        visible={showPassword}
        invalid={Boolean(error)}
      />

      <label className="flex items-center gap-2 text-sm text-muted-foreground">
        <input
          type="checkbox"
          checked={showPassword}
          onChange={(event) => setShowPassword(event.target.checked)}
          className="size-4 accent-primary"
        />
        Mostrar senhas
      </label>

      <Button type="submit" className="h-11 w-full text-sm" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" aria-hidden="true" />}
        {isSubmitting ? 'Salvando...' : 'Salvar nova senha'}
      </Button>
    </form>
  )
}

type PasswordFieldProps = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  visible: boolean
  invalid: boolean
  describedBy?: string
}

function PasswordField({ id, label, value, onChange, visible, invalid, describedBy }: PasswordFieldProps) {
  const Icon = visible ? EyeOff : Eye
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Lock
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id={id}
          name={id}
          type={visible ? 'text' : 'password'}
          autoComplete="new-password"
          className="h-11 bg-card px-9"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          required
        />
        <Icon
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/60"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
