import { useSearchParams } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/auth-layout'
import { LoginForm } from '@/components/auth/login-form'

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
  'conta-criada': {
    tone: 'success',
    message: 'Conta criada. Confirme seu e-mail pelo link enviado e entre abaixo.',
  },
  'email-confirmado': {
    tone: 'success',
    message: 'E-mail confirmado. Entre com suas credenciais.',
  },
  'dispositivo-bloqueado': {
    tone: 'error',
    message:
      'Este computador foi bloqueado ou não está mais autorizado. Entre novamente ou fale com o administrador.',
  },
} as const

function safeRedirect(path: string | null): string {
  if (!path || !path.startsWith('/') || path.startsWith('//')) return '/visao-geral'
  return path
}

export function LoginPage() {
  const [params] = useSearchParams()
  const erro = params.get('erro')
  const aviso = params.get('aviso')
  const key = (erro ?? aviso ?? '') as keyof typeof notices
  const notice = key && key in notices ? notices[key] : undefined

  return (
    <AuthLayout title="Acesse sua conta" description="Informe suas credenciais para entrar no sistema.">
      <LoginForm redirectTo={safeRedirect(params.get('redirecionar'))} notice={notice} />
    </AuthLayout>
  )
}
