import axios from 'axios'

const defaultBaseUrl = import.meta.env?.DEV ? 'http://localhost:8080/api/v1' : '/api/v1'

const api = axios.create({
  baseURL: import.meta.env?.VITE_API_BASE_URL || defaultBaseUrl,
  withCredentials: true,
  timeout: 10_000,
})

const PUBLIC_AUTH_PATHS = new Set([
  '/auth/login',
  '/auth/reissue',
  '/auth/signup',
  '/auth/password-reset',
  '/auth/email-verifications',
  '/auth/email-verifications/verify',
  '/auth/check-email',
  '/auth/check-nickname',
])

let auth
let sessionId = 0

// Pinia와 라우터를 HTTP 모듈에서 직접 불러오지 않는다.
export function setAuthHandlers(handlers) {
  auth = handlers
}

export function setAccessTokenHeader(token) {
  api.defaults.headers.common.Authorization = `Bearer ${token}`
}

export function clearAccessTokenHeader() {
  // 이전 계정에서 보낸 요청은 새 세션의 토큰으로 재시도하지 않는다.
  sessionId++
  for (const headers of [api.defaults.headers.common, api.defaults.headers]) {
    delete headers.Authorization
    delete headers.authorization
  }
}

function isPublicRequest(config) {
  const path = new URL(config.url, 'http://localhost').pathname
    .replace(/^\/api\/v1\//, '/')
    .replace(/\/$/, '')
  return (
    PUBLIC_AUTH_PATHS.has(path) ||
    (config.method === 'get' && /^\/(health|notices(?:\/[^/]+)?)$/.test(path))
  )
}

function hasAuthorization(headers) {
  // AxiosHeaders.has()는 명시적으로 undefined를 지정한 키를 찾지 못한다.
  return Object.keys(headers).some((key) => key.toLowerCase() === 'authorization')
}

api.interceptors.request.use(
  (config) => {
    config._sessionId = sessionId
    const headers = config.headers
    const bearer = api.defaults.headers.common.Authorization
    if (bearer && !hasAuthorization(headers)) {
      headers.set('Authorization', bearer)
    }
    return config
  },
  undefined,
  { synchronous: true }
)

api.interceptors.response.use(undefined, async (error) => {
  const { config, response } = error
  if (
    !auth ||
    response?.status !== 401 ||
    config?._sessionId !== sessionId ||
    config.signal?.aborted ||
    isPublicRequest(config)
  ) {
    throw error
  }

  const sent = config.headers.get('Authorization')
  if (!sent && hasAuthorization(config.headers)) throw error
  const current = api.defaults.headers.common.Authorization
  if (config._retry) {
    if (sent === current) auth.expire()
    throw error
  }

  // 느리게 도착한 401은 이미 회전한 토큰을 재사용한다.
  if (!current || sent === current) {
    try {
      await auth.refresh()
    } catch (refreshError) {
      if (config._sessionId === sessionId) auth.expire()
      throw refreshError
    }
  }
  if (config._sessionId !== sessionId) throw error
  return api.request({
    ...config,
    _retry: true,
    headers: { ...config.headers, Authorization: api.defaults.headers.common.Authorization },
  })
})

export default api
