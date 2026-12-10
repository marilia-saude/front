import type { Metadata } from 'next'
import { AuthLayout } from '@/components/auth/auth-layout'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'

export const metadata: Metadata = {
  title: 'Recuperar senha',
}

type RecoverPageProps = {
  searchParams: Promise<{ email?: string }>
}

export default async function RecoverPasswordPage({ searchParams }: RecoverPageProps) {
  const { email } = await searchParams

  return (
    <AuthLayout
      title="Recuperar senha"
      description="Informe o e-mail cadastrado. Enviaremos um link para você criar uma nova senha."
    >
      <ForgotPasswordForm initialEmail={email ?? ''} />
    </AuthLayout>
  )
}
