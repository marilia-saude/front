import { useSearchParams } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/auth-layout'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'

export function RecuperarSenhaPage() {
  const [params] = useSearchParams()

  return (
    <AuthLayout
      title="Recuperar senha"
      description="Informe o e-mail cadastrado. Enviaremos um link para você criar uma nova senha."
    >
      <ForgotPasswordForm initialEmail={params.get('email') ?? ''} />
    </AuthLayout>
  )
}
