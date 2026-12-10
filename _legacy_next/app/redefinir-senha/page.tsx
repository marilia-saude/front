import type { Metadata } from 'next'
import Link from 'next/link'
import { AuthLayout } from '@/components/auth/auth-layout'
import { FormAlert } from '@/components/auth/form-alert'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { createClient } from '@/lib/supabase/server'
import { isSupabaseConfigured } from '@/lib/supabase/config'

export const metadata: Metadata = {
  title: 'Criar nova senha',
}

export default async function ResetPasswordPage() {
  const user = isSupabaseConfigured()
    ? (await (await createClient()).auth.getUser()).data.user
    : null

  if (!user) {
    return (
      <AuthLayout
        title="Link inválido ou expirado"
        description="Não foi possível validar seu link de recuperação."
      >
        <div className="flex flex-col gap-5">
          <FormAlert tone="error">
            Os links de recuperação valem por tempo limitado e só podem ser usados uma vez.
            Solicite um novo link e abra-o no mesmo navegador em que foi pedido.
          </FormAlert>
          <Link href="/recuperar-senha" className={cn(buttonVariants(), 'h-11 w-full text-sm')}>
            Solicitar novo link
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Criar nova senha"
      description="Defina uma nova senha para acessar o MM Gestão Médica."
    >
      <ResetPasswordForm email={user.email ?? ''} />
    </AuthLayout>
  )
}
