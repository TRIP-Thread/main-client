import api from './axios'

// Imported only by the development login route. Replace with the team's auth flow later.
export async function loginForDevelopment({ email, password }, { signal } = {}) {
  if (!import.meta.env.DEV) throw new Error('Development login unavailable')

  // A failed account switch must not leave the previous account authenticated.
  delete api.defaults.headers.common.Authorization
  delete api.defaults.headers.common.authorization
  delete api.defaults.headers.Authorization
  delete api.defaults.headers.authorization

  const response = await api.post(
    '/auth/login',
    { email, password },
    {
      signal,
      headers: { Authorization: undefined },
    }
  )
  signal?.throwIfAborted()
  const { accessToken: token, user } = response.data.data || {}
  if (
    response.data.success !== true ||
    typeof token !== 'string' ||
    !token ||
    /\s/.test(token) ||
    !/^[1-9]\d*$/.test(String(user?.userId))
  ) {
    throw new Error('Invalid development login response')
  }
  api.defaults.headers.common.Authorization = `Bearer ${token}`
  return user
}
