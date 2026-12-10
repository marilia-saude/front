import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/auth-layout'
import { FormAlert } from '@/components/auth/form-alert'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/stores/auth'

export function ValidateEmailPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const setSession = useAuth((state) => state.setSession)
  const [status, setStatus] = useState<'loading' | 'error'>('loading')
  const [message, setMessage] = useState('')
  const token = params.get('token') ?? ''

  useEffect(() => {
    if (!token) {
      setStatus('error')
      setMessage('Link de confirmação inválido.')
      return
    }
    api.auth
      .verifyEmail(token)
      .then((session) => {
        setSession(session)
        navigate('/login?aviso=email-confirmado', { replace: true })
      })
      .catch((cause: unknown) => {
        setStatus('error')
        setMessage(
          cause instanceof ApiError
            ? cause.message
            : 'Não foi possível confirmar seu e-mail.',
        )
      })
  }, [token, setSession, navigate])

  return (
    <AuthLayout title="Confirmando e-mail" description="Aguarde enquanto validamos seu cadastro.">
      {status === 'loading' ? (
        <p className="text-sm text-muted-foreground">Validando link de confirmação…</p>
      ) : (
        <div className="flex flex-col gap-5">
          <FormAlert tone="error">{message}</FormAlert>
          <Link to="/login" className={cn(buttonVariants(), 'h-11 w-full text-sm')}>
            Voltar para o login
          </Link>
          <Button
            variant="outline"
            className="h-11 w-full text-sm"
            onClick={() => void navigate('/recuperar-senha')}
          >
            Solicitar novo link
          </Button>
        </div>
      )}
    </AuthLayout>
  )
}
