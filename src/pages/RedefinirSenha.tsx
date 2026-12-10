import { Link, useSearchParams } from 'react-router-dom'
import { AuthLayout } from '@/components/auth/auth-layout'
import { FormAlert } from '@/components/auth/form-alert'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export function RedefinirSenhaPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''

  if (!token) {
    return (
      <AuthLayout title="Link inválido ou expirado" description="Não foi possível validar seu link de recuperação.">
        <div className="flex flex-col gap-5">
          <FormAlert tone="error">
            Os links de recuperação valem por tempo limitado e só podem ser usados uma vez.
            Solicite um novo link e abra-o no mesmo navegador em que foi pedido.
          </FormAlert>
          <Link to="/recuperar-senha" className={cn(buttonVariants(), 'h-11 w-full text-sm')}>
            Solicitar novo link
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Criar nova senha" description="Defina uma nova senha para acessar o MM Gestão Médica.">
      <ResetPasswordForm token={token} />
    </AuthLayout>
  )
}
