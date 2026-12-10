import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <div className="grid min-h-svh place-items-center px-6">
      <div className="text-center">
        <p className="font-heading text-4xl font-bold text-primary">404</p>
        <p className="mt-2 text-sm text-muted-foreground">Página não encontrada.</p>
        <Link to="/visao-geral">
          <Button className="mt-6">Voltar ao painel</Button>
        </Link>
      </div>
    </div>
  )
}
