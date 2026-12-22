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
