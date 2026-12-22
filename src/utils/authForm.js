import { getErrorMessage, parseApiError } from './error.js'

export const EMAIL_MAX_LENGTH = 255
export const NICKNAME_MAX_LENGTH = 50
export const PASSWORD_MIN_CODE_POINTS = 8
export const PASSWORD_MAX_UTF8_BYTES = 72
export const VERIFICATION_CODE_LENGTH = 6
export const DEFAULT_CODE_EXPIRES_SECONDS = 300
export const DEFAULT_COOLDOWN_SECONDS = 60
export const PASSWORD_RESET_WINDOW_SECONDS = 300

const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/
const VERIFICATION_CODE_PATTERN = /^\d{6}$/
const GENERIC_INVALID_INPUT_MESSAGES = new Set([
  '입력값이 올바르지 않습니다.',
  '입력한 내용을 다시 확인해 주세요.',
])
const utf8Encoder = new TextEncoder()

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function normalizeNickname(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function getCodePointLength(value) {
  return typeof value === 'string' ? [...value].length : 0
}

export function getUtf8ByteLength(value) {
  return typeof value === 'string' ? utf8Encoder.encode(value).length : 0
}

export function validateEmail(value) {
  const email = normalizeEmail(value)
  if (!email) return '이메일을 입력해 주세요.'
  if (email.length > EMAIL_MAX_LENGTH) return '이메일은 255자 이하로 입력해 주세요.'
  if (!EMAIL_PATTERN.test(email)) return '올바른 이메일 주소를 입력해 주세요.'
  return ''
}

export function validateNickname(value) {
  const nickname = normalizeNickname(value)
  if (!nickname) return '닉네임을 입력해 주세요.'
  if (nickname.length > NICKNAME_MAX_LENGTH) return '닉네임은 50자 이하로 입력해 주세요.'
  return ''
}

export function validatePassword(value) {
  if (typeof value !== 'string' || value.length === 0) return '비밀번호를 입력해 주세요.'
  if (getCodePointLength(value) < PASSWORD_MIN_CODE_POINTS) {
    return '비밀번호는 8자 이상 입력해 주세요.'
  }
  if (getUtf8ByteLength(value) > PASSWORD_MAX_UTF8_BYTES) {
    return '비밀번호는 UTF-8 기준 72바이트 이하로 입력해 주세요.'
  }
  return ''
}

export function validatePasswordConfirm(password, passwordConfirm) {
  if (typeof passwordConfirm !== 'string' || passwordConfirm.length === 0) {
    return '비밀번호를 한 번 더 입력해 주세요.'
  }
  if (password !== passwordConfirm) return '비밀번호가 일치하지 않아요.'
  return ''
}

export function sanitizeVerificationCode(value) {
  return (typeof value === 'string' ? value : '')
    .replace(/\D/g, '')
    .slice(0, VERIFICATION_CODE_LENGTH)
}

export function validateVerificationCode(value) {
  const code = typeof value === 'string' ? value.trim() : ''
  if (!code) return '인증번호 6자리를 입력해 주세요.'
  if (!VERIFICATION_CODE_PATTERN.test(code)) return '인증번호는 숫자 6자리로 입력해 주세요.'
  return ''
}

export function formatCountdown(seconds) {
  const numeric = Number(seconds)
  const clamped = Number.isFinite(numeric) ? Math.max(0, Math.ceil(numeric)) : 0
  const minutes = Math.floor(clamped / 60)
  const remainSeconds = clamped % 60
  return `${String(minutes).padStart(2, '0')}:${String(remainSeconds).padStart(2, '0')}`
}

export function getRemainingSeconds(targetTimestamp, now = Date.now()) {
  if (!Number.isFinite(targetTimestamp) || targetTimestamp <= now) return 0
  return Math.ceil((targetTimestamp - now) / 1000)
}

export function getRetryAfterSeconds(error, fallback = DEFAULT_COOLDOWN_SECONDS) {
  const { details } = parseApiError(error)
  const raw = details?.retryAfterSeconds
  if (raw !== undefined && raw !== null && raw !== '') {
    const parsed = Number(raw)
    if (Number.isFinite(parsed) && parsed >= 0) {
      return Math.max(1, Math.ceil(parsed))
    }
  }
  return fallback
}

export function getAuthErrorMessage(error, { purpose, fallback } = {}) {
  const { code, message, errors } = parseApiError(error)
  switch (code) {
    case 'AUTH_EMAIL_ALREADY_EXISTS':
      return '이미 가입된 이메일이에요. 기존 계정으로 로그인하거나 비밀번호를 찾아 주세요.'
    case 'USER_NOT_FOUND':
      return '가입된 이메일을 찾을 수 없어요. 이메일 주소를 다시 확인해 주세요.'
    case 'AUTH_WITHDRAWN_USER':
      return purpose === 'PASSWORD_RESET'
        ? '탈퇴한 계정은 비밀번호를 재설정할 수 없어요.'
        : '탈퇴한 계정이에요. 해당 이메일은 다시 사용할 수 없어요.'
    case 'AUTH_EMAIL_COOLDOWN': {
      const retryAfter = getRetryAfterSeconds(error, DEFAULT_COOLDOWN_SECONDS)
      return `인증번호는 ${retryAfter}초 후에 다시 요청할 수 있어요.`
    }
    case 'AUTH_EMAIL_SEND_FAILED':
      return '인증 이메일을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'
    case 'AUTH_EMAIL_CODE_INVALID':
      return '인증번호가 일치하지 않아요. 인증번호를 다시 확인해 주세요.'
    case 'AUTH_EMAIL_CODE_EXPIRED':
      return '인증 시간이 만료되었어요. 인증번호를 다시 발송해 주세요.'
    case 'AUTH_EMAIL_CODE_ALREADY_USED':
      return '이미 사용된 인증번호예요. 새 인증번호를 요청해 주세요.'
    case 'AUTH_EMAIL_CODE_ATTEMPTS_EXCEEDED':
      return '인증번호를 5회 잘못 입력해 검증이 차단되었어요. 새 인증번호를 요청해 주세요.'
    case 'AUTH_EMAIL_NOT_VERIFIED':
      return purpose === 'PASSWORD_RESET'
        ? '이메일 인증이 만료되었거나 완료되지 않았어요. 이메일 인증을 다시 진행해 주세요.'
        : '이메일 인증을 먼저 완료해 주세요.'
    case 'AUTH_PASSWORD_MISMATCH':
      return '비밀번호와 비밀번호 확인이 일치하지 않아요.'
    case 'USER_NICKNAME_ALREADY_EXISTS':
      return '이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요.'
    case 'COMMON_INVALID_INPUT':
      if (!errors.length && message && !GENERIC_INVALID_INPUT_MESSAGES.has(message)) {
        return message
      }
      return '입력한 내용을 다시 확인해 주세요.'
  }
  return getErrorMessage(error, fallback || '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.')
}

export function createEmailVerificationState(email = '') {
  return {
    email,
    requestedEmail: '',
    code: '',
    status: 'idle',
    verificationToken: '',
    verifiedAt: null,
    codeExpiresAt: null,
    attemptsExceeded: false,
  }
}

export function resetEmailVerificationOnEmailChange(state, nextEmail) {
  const value = typeof nextEmail === 'string' ? nextEmail : ''
  const changedFromRequested =
    Boolean(state.requestedEmail || state.verificationToken || state.status !== 'idle') &&
    value !== state.requestedEmail
  if (!changedFromRequested) {
    return {
      ...state,
      email: value,
    }
  }
  return createEmailVerificationState(value)
}

export function createNicknameCheckState(nickname = '') {
  return {
    nickname,
    checkedNickname: '',
    status: 'idle',
  }
}

export function resetNicknameCheckOnChange(state, nextNickname) {
  const value = typeof nextNickname === 'string' ? nextNickname : ''
  if (state.checkedNickname && value !== state.checkedNickname) {
    return createNicknameCheckState(value)
  }
  if (!state.checkedNickname && state.status !== 'idle') {
    return createNicknameCheckState(value)
  }
  return {
    ...state,
    nickname: value,
  }
}

export function canSubmitSignup({
  emailVerified,
  verificationToken,
  nicknameAvailable,
  checkedNickname,
  nickname,
  password,
  passwordConfirm,
}) {
  return Boolean(
    emailVerified &&
    verificationToken &&
    nicknameAvailable &&
    checkedNickname &&
    nickname === checkedNickname &&
    !validatePassword(password) &&
    !validatePasswordConfirm(password, passwordConfirm)
  )
}

export function canSubmitPasswordReset({
  emailVerified,
  verificationToken,
  resetExpired,
  newPassword,
  newPasswordConfirm,
}) {
  return Boolean(
    emailVerified &&
    verificationToken &&
    !resetExpired &&
    !validatePassword(newPassword) &&
    !validatePasswordConfirm(newPassword, newPasswordConfirm)
  )
}
