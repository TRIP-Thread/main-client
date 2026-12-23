import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as authApi from '../api/auth.js'
import api, { clearAccessTokenHeader, setAccessTokenHeader } from '../api/axios.js'
import {
  canSubmitPasswordReset,
  canSubmitSignup,
  createEmailVerificationState,
  createNicknameCheckState,
  formatCountdown,
  getAuthErrorMessage,
  getCodePointLength,
  getRemainingSeconds,
  getRetryAfterSeconds,
  getUtf8ByteLength,
  normalizeEmail,
  normalizeNickname,
  resetEmailVerificationOnEmailChange,
  resetNicknameCheckOnChange,
  sanitizeVerificationCode,
  validateEmail,
  validateNickname,
  validatePassword,
  validatePasswordConfirm,
  validateVerificationCode,
} from './authForm.js'

function apiError(code, { message = '', errors = [], details = {} } = {}) {
  return { response: { data: { code, message, errors, details } } }
}

test('이메일 형식과 최대 255자 길이를 검증한다', () => {
  assert.equal(normalizeEmail('  traveler@example.com  '), 'traveler@example.com')
  assert.equal(validateEmail('traveler@example.com'), '')
  assert.equal(validateEmail('  user.name+1@sub.example.co.kr '), '')

  const maxValidEmail = `${'a'.repeat(243)}@example.com`
  assert.equal(maxValidEmail.length, 255)
  assert.equal(validateEmail(maxValidEmail), '')
  assert.ok(validateEmail(`${'a'.repeat(244)}@example.com`))

  for (const invalid of ['', '   ', 'traveler', 'traveler@', '@example.com', 'a@b', 'a b@c.com']) {
    assert.ok(validateEmail(invalid), String(invalid))
  }
})

test('닉네임은 필수 입력과 최대 50자만 검증하고 문자 조합을 제한하지 않는다', () => {
  assert.equal(normalizeNickname('  제주러버  '), '제주러버')
  assert.equal(validateNickname('가'), '')
  assert.equal(validateNickname('제주 러버 ✈️!'), '')
  assert.equal(validateNickname('a'.repeat(50)), '')
  assert.ok(validateNickname(''))
  assert.ok(validateNickname('   \t\n  '))
  assert.ok(validateNickname('a'.repeat(51)))
})

test('비밀번호는 공백을 유지하고 코드 포인트 8자 이상, UTF-8 72바이트 이하를 검증한다', () => {
  assert.equal(getCodePointLength('🧳'.repeat(8)), 8)
  assert.equal(getUtf8ByteLength('가'.repeat(24)), 72)
  assert.equal(getUtf8ByteLength('🧳'.repeat(18)), 72)

  // 최소 길이 경계 (코드 포인트 기준)
  assert.ok(validatePassword(''))
  assert.ok(validatePassword('1234567'))
  assert.ok(validatePassword('🧳'.repeat(7)))
  assert.equal(validatePassword('12345678'), '')
  assert.equal(validatePassword('        '), '')
  assert.equal(validatePassword('🧳'.repeat(8)), '')

  // UTF-8 72바이트 경계 (ASCII, 한글 3바이트, 이모지 4바이트, 혼합)
  assert.equal(validatePassword('a'.repeat(72)), '')
  assert.ok(validatePassword('a'.repeat(73)))
  assert.equal(validatePassword('가'.repeat(24)), '')
  assert.ok(validatePassword('가'.repeat(25)))
  assert.equal(validatePassword('🧳'.repeat(18)), '')
  assert.ok(validatePassword('🧳'.repeat(19)))
  assert.equal(validatePassword(`${'a'.repeat(69)}가`), '')
  assert.ok(validatePassword(`${'a'.repeat(70)}가`))

  // 비밀번호 확인 일치 여부 (공백 트림 없음)
  assert.equal(validatePasswordConfirm('pass 1234', 'pass 1234'), '')
  assert.ok(validatePasswordConfirm('pass 1234', 'pass 1234 '))
  assert.ok(validatePasswordConfirm('pass 1234', ''))
})

test('인증번호는 숫자 6자리로 정제하고 검증한다', () => {
  assert.equal(sanitizeVerificationCode(' 48-29a1099 '), '482910')
  assert.equal(validateVerificationCode('482910'), '')
  assert.ok(validateVerificationCode(''))
  assert.ok(validateVerificationCode('12345'))
  assert.ok(validateVerificationCode('12345a'))
  assert.ok(validateVerificationCode('1234567'))
})

test('타이머 포맷과 서버 쿨타임 초 추출을 처리한다', () => {
  assert.equal(formatCountdown(300), '05:00')
  assert.equal(formatCountdown(299), '04:59')
  assert.equal(formatCountdown(5), '00:05')
  assert.equal(formatCountdown(0), '00:00')
  assert.equal(formatCountdown(-10), '00:00')

  const base = 1_000_000
  assert.equal(getRemainingSeconds(base + 59_100, base), 60)
  assert.equal(getRemainingSeconds(base, base), 0)
  assert.equal(getRemainingSeconds(base - 5000, base), 0)

  assert.equal(
    getRetryAfterSeconds(apiError('AUTH_EMAIL_COOLDOWN', { details: { retryAfterSeconds: 42 } })),
    42
  )
  assert.equal(
    getRetryAfterSeconds(apiError('AUTH_EMAIL_COOLDOWN', { details: { retryAfterSeconds: 0 } })),
    1
  )
  assert.equal(getRetryAfterSeconds(apiError('AUTH_EMAIL_COOLDOWN', { details: {} }), 60), 60)
})

test('이메일 변경 시 기존 인증 완료 상태와 verificationToken을 즉시 초기화한다', () => {
  const verifiedState = {
    email: 'traveler@example.com',
    requestedEmail: 'traveler@example.com',
    code: '482910',
    status: 'verified',
    verificationToken: 'signed-token',
    verifiedAt: 1_700_000_000_000,
    codeExpiresAt: null,
    attemptsExceeded: false,
  }

  // 같은 주소면 인증 상태 유지
  const same = resetEmailVerificationOnEmailChange(verifiedState, 'traveler@example.com')
  assert.equal(same.status, 'verified')
  assert.equal(same.verificationToken, 'signed-token')

  // 이메일이 조금이라도 바뀌면 즉시 초기화
  const changed = resetEmailVerificationOnEmailChange(verifiedState, 'other@example.com')
  assert.deepEqual(changed, createEmailVerificationState('other@example.com'))
  assert.equal(changed.status, 'idle')
  assert.equal(changed.verificationToken, '')

  // 공백 추가 등 미세 변경도 즉시 초기화
  const spaced = resetEmailVerificationOnEmailChange(verifiedState, 'traveler@example.com ')
  assert.equal(spaced.status, 'idle')
  assert.equal(spaced.verificationToken, '')

  // 인증번호 발송 상태에서 이메일 변경 시에도 초기화
  const sentState = {
    ...createEmailVerificationState('traveler@example.com'),
    requestedEmail: 'traveler@example.com',
    status: 'sent',
    code: '1234',
    codeExpiresAt: 1_700_000_300_000,
    attemptsExceeded: true,
  }
  const resetFromSent = resetEmailVerificationOnEmailChange(sentState, 'traveler2@example.com')
  assert.deepEqual(resetFromSent, createEmailVerificationState('traveler2@example.com'))
})

test('닉네임 수정 시 중복 확인 상태를 초기화하고 제출 가능 조건을 계산한다', () => {
  const checked = { nickname: '제주러버', checkedNickname: '제주러버', status: 'available' }
  assert.equal(resetNicknameCheckOnChange(checked, '제주러버').status, 'available')
  assert.deepEqual(
    resetNicknameCheckOnChange(checked, '새제주러버'),
    createNicknameCheckState('새제주러버')
  )

  const validSignup = {
    emailVerified: true,
    verificationToken: 'token',
    nicknameAvailable: true,
    checkedNickname: '제주러버',
    nickname: '제주러버',
    password: 'password1234',
    passwordConfirm: 'password1234',
  }
  assert.equal(canSubmitSignup(validSignup), true)
  assert.equal(canSubmitSignup({ ...validSignup, emailVerified: false }), false)
  assert.equal(canSubmitSignup({ ...validSignup, verificationToken: '' }), false)
  assert.equal(canSubmitSignup({ ...validSignup, nicknameAvailable: false }), false)
  assert.equal(canSubmitSignup({ ...validSignup, nickname: '다른닉네임' }), false)
  assert.equal(canSubmitSignup({ ...validSignup, password: 'short' }), false)
  assert.equal(canSubmitSignup({ ...validSignup, passwordConfirm: 'mismatch1234' }), false)

  const validReset = {
    emailVerified: true,
    verificationToken: 'token',
    resetExpired: false,
    newPassword: 'newpassword1234',
    newPasswordConfirm: 'newpassword1234',
  }
  assert.equal(canSubmitPasswordReset(validReset), true)
  assert.equal(canSubmitPasswordReset({ ...validReset, resetExpired: true }), false)
  assert.equal(canSubmitPasswordReset({ ...validReset, verificationToken: '' }), false)
  assert.equal(
    canSubmitPasswordReset({
      ...validReset,
      newPassword: '가'.repeat(25),
      newPasswordConfirm: '가'.repeat(25),
    }),
    false
  )
})

test('인증·회원가입·비밀번호 재설정 오류 코드를 사용자 친화적 메시지로 매핑한다', () => {
  assert.match(getAuthErrorMessage(apiError('AUTH_EMAIL_ALREADY_EXISTS')), /이미 가입된 이메일/)
  assert.match(getAuthErrorMessage(apiError('USER_NOT_FOUND')), /가입된 이메일을 찾을 수 없어요/)
  assert.match(
    getAuthErrorMessage(apiError('AUTH_WITHDRAWN_USER'), { purpose: 'PASSWORD_RESET' }),
    /탈퇴한 계정.*재설정/
  )
  assert.match(
    getAuthErrorMessage(apiError('AUTH_EMAIL_COOLDOWN', { details: { retryAfterSeconds: 35 } })),
    /35초/
  )
  assert.match(getAuthErrorMessage(apiError('AUTH_EMAIL_SEND_FAILED')), /보내지 못했어요/)
  assert.match(getAuthErrorMessage(apiError('AUTH_EMAIL_CODE_INVALID')), /일치하지 않아요/)
  assert.match(getAuthErrorMessage(apiError('AUTH_EMAIL_CODE_EXPIRED')), /만료/)
  assert.match(getAuthErrorMessage(apiError('AUTH_EMAIL_CODE_ALREADY_USED')), /이미 사용된/)
  assert.match(getAuthErrorMessage(apiError('AUTH_EMAIL_CODE_ATTEMPTS_EXCEEDED')), /5회/)
  assert.match(
    getAuthErrorMessage(apiError('AUTH_EMAIL_NOT_VERIFIED'), { purpose: 'SIGNUP' }),
    /이메일 인증을 먼저/
  )
  assert.match(
    getAuthErrorMessage(apiError('AUTH_EMAIL_NOT_VERIFIED'), { purpose: 'PASSWORD_RESET' }),
    /만료되었거나 완료되지 않았어요/
  )
  assert.match(getAuthErrorMessage(apiError('AUTH_PASSWORD_MISMATCH')), /일치하지 않아요/)
  assert.match(
    getAuthErrorMessage(apiError('USER_NICKNAME_ALREADY_EXISTS')),
    /이미 사용 중인 닉네임/
  )
  assert.equal(
    getAuthErrorMessage(
      apiError('COMMON_INVALID_INPUT', {
        message: '비밀번호는 UTF-8 기준 72바이트 이하여야 합니다.',
      })
    ),
    '비밀번호는 UTF-8 기준 72바이트 이하여야 합니다.'
  )
  assert.match(getAuthErrorMessage({ code: 'ERR_NETWORK' }), /네트워크/)
})

test('회원가입 및 비밀번호 재설정 공개 API가 계약 경로로 익명 요청을 보낸다', async () => {
  const originalAdapter = api.defaults.adapter
  const calls = []
  setAccessTokenHeader('stale-token')
  api.defaults.adapter = async (config) => {
    calls.push(config)
    return { config, status: 200, data: { success: true, data: { ok: true, url: config.url } } }
  }

  try {
    const controller = new AbortController()
    const emailRes = await authApi.checkEmail('traveler@example.com', { signal: controller.signal })
    assert.deepEqual(emailRes, { ok: true, url: '/auth/check-email' })
    assert.equal(calls.at(-1).method, 'get')
    assert.deepEqual(calls.at(-1).params, { email: 'traveler@example.com' })
    assert.equal(calls.at(-1).headers.Authorization, undefined)
    assert.equal(calls.at(-1).signal, controller.signal)

    await authApi.checkNickname('제주러버')
    assert.equal(calls.at(-1).url, '/auth/check-nickname')
    assert.deepEqual(calls.at(-1).params, { nickname: '제주러버' })
    assert.equal(calls.at(-1).headers.Authorization, undefined)

    await authApi.sendEmailVerification({ email: 'traveler@example.com', purpose: 'SIGNUP' })
    assert.equal(calls.at(-1).url, '/auth/email-verifications')
    assert.equal(calls.at(-1).method, 'post')
    assert.deepEqual(JSON.parse(calls.at(-1).data), {
      email: 'traveler@example.com',
      purpose: 'SIGNUP',
    })
    assert.equal(calls.at(-1).headers.Authorization, undefined)

    await authApi.verifyEmailVerification({
      email: 'traveler@example.com',
      purpose: 'SIGNUP',
      code: '482910',
    })
    assert.equal(calls.at(-1).url, '/auth/email-verifications/verify')
    assert.deepEqual(JSON.parse(calls.at(-1).data), {
      email: 'traveler@example.com',
      purpose: 'SIGNUP',
      code: '482910',
    })
    assert.equal(calls.at(-1).headers.Authorization, undefined)

    await authApi.signup({
      email: 'traveler@example.com',
      password: 'password1234',
      passwordConfirm: 'password1234',
      nickname: '제주러버',
      verificationToken: 'signed-token',
    })
    assert.equal(calls.at(-1).url, '/auth/signup')
    assert.deepEqual(JSON.parse(calls.at(-1).data), {
      email: 'traveler@example.com',
      password: 'password1234',
      passwordConfirm: 'password1234',
      nickname: '제주러버',
      verificationToken: 'signed-token',
    })
    assert.equal(calls.at(-1).headers.Authorization, undefined)

    await authApi.resetPassword({
      email: 'traveler@example.com',
      newPassword: 'newpassword1234',
      newPasswordConfirm: 'newpassword1234',
      verificationToken: 'reset-token',
    })
    assert.equal(calls.at(-1).url, '/auth/password-reset')
    assert.deepEqual(JSON.parse(calls.at(-1).data), {
      email: 'traveler@example.com',
      newPassword: 'newpassword1234',
      newPasswordConfirm: 'newpassword1234',
      verificationToken: 'reset-token',
    })
    assert.equal(calls.at(-1).headers.Authorization, undefined)
  } finally {
    api.defaults.adapter = originalAdapter
    clearAccessTokenHeader()
  }
})
