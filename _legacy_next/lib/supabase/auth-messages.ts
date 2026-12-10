import type { AuthError } from '@supabase/supabase-js'

type AuthContext = 'login' | 'recuperacao' | 'nova-senha'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(email: string) {
  return EMAIL_PATTERN.test(email)
}

export const MIN_PASSWORD_LENGTH = 8

export function getAuthErrorMessage(error: AuthError, context: AuthContext): string {
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) {
    return 'Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.'
  }

  if (error.status === 429 || error.code?.startsWith('over_')) {
    return context === 'recuperacao'
      ? 'Muitas solicitações de recuperação em pouco tempo. Aguarde alguns minutos e tente novamente.'
      : 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.'
  }

  switch (error.code) {
    case 'invalid_credentials':
      return 'E-mail ou senha incorretos. Confira os dados ou use "Esqueci minha senha".'
    case 'email_not_confirmed':
      return 'Seu e-mail ainda não foi confirmado. Abra o link de confirmação enviado para sua caixa de entrada.'
    case 'user_banned':
      return 'Seu acesso está suspenso. Procure a Administradora do sistema.'
    case 'email_address_invalid':
      return 'Informe um endereço de e-mail válido.'
    case 'weak_password':
      return `A senha é fraca. Use pelo menos ${MIN_PASSWORD_LENGTH} caracteres, combinando letras, números e símbolos.`
    case 'same_password':
      return 'A nova senha precisa ser diferente da senha atual.'
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
      return 'O link de recuperação expirou ou já foi usado. Solicite um novo link.'
  }

  return 'Ocorreu um erro inesperado. Tente novamente em instantes.'
}

const INTERNAL_ORIGIN = 'http://interno.invalid'
const UNSAFE_REDIRECT_CHARS = /[\u0000-\u001F\u007F\\]/

export function safeRedirectPath(value: string | null | undefined, fallback = '/visao-geral') {
  if (typeof value !== 'string' || !value.startsWith('/') || UNSAFE_REDIRECT_CHARS.test(value)) {
    return fallback
  }

  let url: URL
  try {
    url = new URL(value, INTERNAL_ORIGIN)
  } catch {
    return fallback
  }

  if (url.origin !== INTERNAL_ORIGIN) {
    return fallback
  }

  return `${url.pathname}${url.search}${url.hash}`
}
