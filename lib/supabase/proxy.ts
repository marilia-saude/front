import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/lib/supabase/database.types'
import { supabaseAnonKey, supabaseUrl } from '@/lib/supabase/config'

const PUBLIC_PATHS = ['/login', '/recuperar-senha', '/redefinir-senha', '/auth']
const GUEST_ONLY_PATHS = ['/login', '/recuperar-senha']

function matches(pathname: string, paths: string[]) {
  return paths.some((path) => pathname === path || pathname.startsWith(`${path}/`))
}

function redirectToLogin(request: NextRequest) {
  const url = request.nextUrl.clone()
  url.pathname = '/login'
  url.search = ''
  if (request.nextUrl.pathname !== '/') {
    url.searchParams.set('redirecionar', request.nextUrl.pathname + request.nextUrl.search)
  }
  return NextResponse.redirect(url)
}

export async function updateSession(request: NextRequest) {
  const { pathname } = request.nextUrl
  const isPublic = pathname === '/' || matches(pathname, PUBLIC_PATHS)

  if (!supabaseUrl || !supabaseAnonKey) {
    return isPublic ? NextResponse.next({ request }) : redirectToLogin(request)
  }

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient<Database>(supabaseUrl, supabaseAnonKey, {
    cookieOptions: { secure: process.env.NODE_ENV === 'production' },
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        )
      },
    },
  })

  // getUser() valida o token no Supabase Auth e renova a sessão; não insira código antes dele.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user && !isPublic) {
    return redirectToLogin(request)
  }

  if (user && matches(pathname, GUEST_ONLY_PATHS)) {
    const url = request.nextUrl.clone()
    url.pathname = '/visao-geral'
    url.search = ''
    const redirect = NextResponse.redirect(url)
    supabaseResponse.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie))
    return redirect
  }

  return supabaseResponse
}
