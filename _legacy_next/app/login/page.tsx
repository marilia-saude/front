import type { Metadata } from 'next'
import { AuthLayout } from '@/components/auth/auth-layout'
import { LoginForm } from '@/components/auth/login-form'
import { safeRedirectPath } from '@/lib/supabase/auth-messages'

export const metadata: Metadata = {
  title: 'Entrar',
}

const notices = {
  'link-invalido': {
    tone: 'error',
    message:
      'O link de acesso é inválido ou já foi usado. Solicite um novo link de recuperação e abra-o no mesmo navegador em que foi pedido.',
  },
  'link-expirado': {
    tone: 'error',
    message: 'O link de recuperação expirou. Solicite um novo link para redefinir sua senha.',
  },
  'senha-atualizada': {
    tone: 'success',
    message: 'Senha atualizada com sucesso. Entre com sua nova senha.',
  },
  'sessao-encerrada': {
    tone: 'success',
    message: 'Você saiu do sistema com segurança.',
  },
} as const

type LoginPageProps = {
  searchParams: Promise<{ erro?: string; aviso?: string; redirecionar?: string }>
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { erro, aviso, redirecionar } = await searchParams
  const key = (erro ?? aviso) as keyof typeof notices | undefined
  const notice = key && key in notices ? notices[key] : undefined

  return (
    <AuthLayout
      title="Acesse sua conta"
      description="Informe suas credenciais para entrar no sistema."
    >
      <LoginForm redirectTo={safeRedirectPath(redirecionar)} notice={notice} />
    </AuthLayout>
  )
}
