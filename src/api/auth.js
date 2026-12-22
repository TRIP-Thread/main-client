import api from './axios.js'

const anonymous = { Authorization: undefined }

export async function login({ email, password }, { signal } = {}) {
  const response = await api.post(
    '/auth/login',
    { email, password },
    { headers: anonymous, signal }
  )
  return response.data.data
}

export async function reissueToken({ signal } = {}) {
  const response = await api.post('/auth/reissue', null, { headers: anonymous, signal })
  return response.data.data
}

export async function logout() {
  await api.post('/auth/logout')
}

export async function fetchCurrentUser({ signal } = {}) {
  const response = await api.get('/users/me', { signal })
  return response.data.data
}

export async function checkEmail(email, { signal } = {}) {
  const response = await api.get('/auth/check-email', {
    params: { email },
    headers: anonymous,
    signal,
  })
  return response.data.data
}

export async function checkNickname(nickname, { signal } = {}) {
  const response = await api.get('/auth/check-nickname', {
    params: { nickname },
    headers: anonymous,
    signal,
  })
  return response.data.data
}

export async function sendEmailVerification({ email, purpose }, { signal } = {}) {
  const response = await api.post(
    '/auth/email-verifications',
    { email, purpose },
    { headers: anonymous, signal }
  )
  return response.data.data
}

export async function verifyEmailVerification({ email, purpose, code }, { signal } = {}) {
  const response = await api.post(
    '/auth/email-verifications/verify',
    { email, purpose, code },
    { headers: anonymous, signal }
  )
  return response.data.data
}

export async function signup(
  { email, password, passwordConfirm, nickname, verificationToken },
  { signal } = {}
) {
  const response = await api.post(
    '/auth/signup',
    { email, password, passwordConfirm, nickname, verificationToken },
    { headers: anonymous, signal }
  )
  return response.data.data
}

export async function resetPassword(
  { email, newPassword, newPasswordConfirm, verificationToken },
  { signal } = {}
) {
  const response = await api.post(
    '/auth/password-reset',
    { email, newPassword, newPasswordConfirm, verificationToken },
    { headers: anonymous, signal }
  )
  return response.data.data
}
