const TEMPORARY_FLAG = 'mm:sessao-temporaria'
const BROWSER_SESSION_COOKIE = 'mm_sessao_navegador'

// Sem "Manter conectado", a sessão termina quando o navegador é fechado:
// o cookie de marcação não tem validade e desaparece ao encerrar o navegador.
export function markBrowserSession(remember: boolean) {
  if (remember) {
    window.localStorage.removeItem(TEMPORARY_FLAG)
  } else {
    window.localStorage.setItem(TEMPORARY_FLAG, '1')
  }
  document.cookie = `${BROWSER_SESSION_COOKIE}=1; path=/; SameSite=Lax`
}

export function isExpiredTemporarySession() {
  const isTemporary = window.localStorage.getItem(TEMPORARY_FLAG) === '1'
  const hasBrowserSession = document.cookie
    .split('; ')
    .some((entry) => entry.startsWith(`${BROWSER_SESSION_COOKIE}=`))
  return isTemporary && !hasBrowserSession
}

export function clearSessionPreference() {
  window.localStorage.removeItem(TEMPORARY_FLAG)
  document.cookie = `${BROWSER_SESSION_COOKIE}=; path=/; max-age=0; SameSite=Lax`
}
