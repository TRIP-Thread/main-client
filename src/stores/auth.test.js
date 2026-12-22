import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { createApp, ref } from 'vue'
import { routerKey } from 'vue-router'
import { createPinia } from 'pinia'
import { AxiosError } from 'axios'
import api, { clearAccessTokenHeader } from '../api/axios.js'
import { useAuthStore } from './auth.js'

const user = {
  userId: 1,
  email: 'user@example.com',
  nickname: '여행자',
  profileImageUrl: null,
  role: 'USER',
}
const credentials = { email: user.email, password: ' test input ' }
const token = { accessToken: 'new', expiresInSeconds: 1800 }
let auth
let calls
let redirects

function respondWith(handler) {
  api.defaults.adapter = async (config) => {
    calls.push(config)
    const data = await handler(config)
    if (typeof data === 'number') {
      throw new AxiosError('failed', 'ERR_BAD_REQUEST', config, null, { status: data, config })
    }
    return { config, status: 200, data: { success: true, data } }
  }
}

beforeEach(() => {
  clearAccessTokenHeader()
  calls = []
  redirects = []
  const pinia = createPinia()
  createApp({})
    .use(pinia)
    .provide(routerKey, {
      currentRoute: ref({ fullPath: '/trips/3?invite=1', matched: [{}], meta: {} }),
      replace: (to) => redirects.push(to),
    })
  auth = useAuthStore(pinia)
  respondWith(() => ({ ...token, accessToken: 'old', user }))
})

test('로그인 본문과 사용자 및 STOMP 기본 헤더를 동기화하고 세션 해제 시 모두 지운다', async () => {
  await auth.login(credentials)
  assert.equal(calls[0].url, '/auth/login')
  assert.equal(calls[0].method, 'post')
  assert.deepEqual(JSON.parse(calls[0].data), credentials)
  assert.equal(auth.isAuthenticated, true)
  assert.deepEqual(auth.user, user)
  const headers = api.defaults.headers
  assert.equal(headers.common.Authorization, 'Bearer old')
  headers.authorization = headers.Authorization = headers.common.authorization = 'old'
  auth.clearSession()
  for (const target of [headers.common, headers]) {
    assert.ok(!('Authorization' in target) && !('authorization' in target))
  }
  assert.equal(auth.accessToken, null)
  assert.equal(auth.user, null)
  assert.equal(auth.isAuthenticated, false)
})

test('최초 세션 복원은 한 번만 회전하고 내 프로필에서 사용자 정보만 동기화한다', async () => {
  respondWith(({ url }) => (url === '/auth/reissue' ? token : { ...user, postCount: 2 }))
  await Promise.all([auth.bootstrapSession(), auth.bootstrapSession()])
  await auth.bootstrapSession()
  assert.deepEqual(
    calls.map((c) => c.url),
    ['/auth/reissue', '/users/me']
  )
  assert.equal(calls[1].headers.Authorization, 'Bearer new')
  assert.deepEqual(auth.user, user)
  assert.ok(auth.initialized && auth.isAuthenticated)
})

test('쿠키가 거절되면 초기화를 반복하지 않고 로그인 이동은 가드에 맡긴다', async () => {
  respondWith(() => 401)
  await auth.bootstrapSession()
  await auth.bootstrapSession()
  assert.ok(auth.initialized && !auth.isAuthenticated)
  assert.equal(calls.length, 1)
  assert.equal(redirects.length, 0)
})

test('프로필 조회 실패 시 비로그인으로 확정한다', async () => {
  respondWith(({ url }) => (url === '/auth/reissue' ? token : 503))
  await auth.bootstrapSession()
  assert.ok(auth.initialized && !auth.isAuthenticated)
  assert.equal(api.defaults.headers.common.Authorization, undefined)
})

test('동시 401과 뒤늦게 도착한 401은 한 번만 재발급하고 원요청별로 한 번 재시도한다', async () => {
  await auth.login(credentials)
  const delayed = Promise.withResolvers()
  respondWith(({ url, _retry }) => {
    if (url === '/auth/reissue') return token
    if (_retry) return {}
    return url === '/slow' ? delayed.promise : 401
  })
  const slow = api.get('/slow')
  await Promise.all([api.get('/trips'), api.post('/trips', { title: '부산' })])
  delayed.resolve(401)
  await slow
  const reissues = calls.filter((c) => c.url === '/auth/reissue')
  assert.equal(reissues.length, 1)
  assert.equal(reissues[0].headers.Authorization, undefined)
  const retries = calls.filter((c) => c._retry)
  assert.equal(retries.length, 3)
  assert.ok(retries.every((c) => c.headers.Authorization === 'Bearer new'))
  assert.equal(auth.accessToken, 'new')
  assert.equal(api.defaults.headers.common.Authorization, 'Bearer new')
  assert.equal(retries.find((c) => c.method === 'post').data, JSON.stringify({ title: '부산' }))
})

test('재시도도 401이면 반복하지 않고 보호 경로를 보존한다', async () => {
  await auth.login(credentials)
  respondWith(({ url }) => (url === '/auth/reissue' ? token : 401))
  await assert.rejects(api.get('/trips'))
  assert.equal(calls.length, 4)
  assert.equal(auth.isAuthenticated, false)
  assert.deepEqual(redirects, [
    { name: 'login', query: { redirect: '/trips/3?invite=1', expired: '1' }, replace: true },
  ])
})

test('재발급 실패를 공유하고 세션 종료와 이동은 한 번만 수행한다', async () => {
  await auth.login(credentials)
  respondWith(() => 401)
  await Promise.all([assert.rejects(api.get('/a')), assert.rejects(api.get('/b'))])
  assert.equal(calls.filter((c) => c.url === '/auth/reissue').length, 1)
  assert.equal(redirects.length, 1)
  assert.equal(auth.accessToken, null)
})

test('공개 API, 명시적으로 비운 헤더와 403은 재발급 대상에서 제외한다', async () => {
  await auth.login(credentials)
  respondWith(({ url }) => (url === '/denied' ? 403 : 401))
  for (const path of [
    'login',
    'signup',
    'reissue',
    'email-verifications',
    'email-verifications/verify',
    'password-reset',
    'check-email',
    'check-nickname',
  ]) {
    await assert.rejects(api.post('/auth/' + path + '?a=b'))
  }
  await assert.rejects(api.get('/notices/10'))
  await assert.rejects(api.get('/denied'))
  for (const value of [null, undefined, false, '']) {
    await assert.rejects(api.get('/optional', { headers: { Authorization: value } }))
    assert.equal(calls.at(-1).headers.Authorization, value)
  }
  assert.ok(!calls.some((c) => c._retry || c.url === '/auth/reissue'))
  assert.ok(auth.isAuthenticated)
})

test('세션 종료 뒤에 재발급 응답이 도착해도 세션을 복구하지 않는다', async () => {
  await auth.login(credentials)
  const started = Promise.withResolvers()
  const refresh = Promise.withResolvers()
  respondWith(({ url }) => {
    if (url !== '/auth/reissue') return 401
    started.resolve()
    return refresh.promise
  })
  const pending = api.get('/trips')
  await started.promise
  auth.clearSession()
  refresh.resolve(token)
  await assert.rejects(pending)
  assert.equal(api.defaults.headers.common.Authorization, undefined)
  assert.equal(auth.accessToken, null)
  assert.equal(calls.length, 3)
})

test('다른 계정으로 전환한 뒤 이전 요청의 401을 재시도하지 않는다', async () => {
  await auth.login(credentials)
  const delayed = Promise.withResolvers()
  respondWith(({ url }) =>
    url === '/auth/login' ? { ...token, user: { ...user, userId: 2 } } : delayed.promise
  )
  const old = api.get('/trips')
  await auth.login(credentials)
  delayed.resolve(401)
  await assert.rejects(old)
  assert.equal(calls.length, 3)
  assert.equal(auth.user.userId, 2)
})

test('이미 만료된 토큰은 로그아웃 전에 재발급하고 중복 호출을 막는다', async () => {
  respondWith(({ url }) =>
    url === '/auth/login' ? { ...token, expiresInSeconds: 0, user } : token
  )
  await auth.login(credentials)
  await Promise.all([auth.logout(), auth.logout()])
  assert.deepEqual(
    calls.map((c) => c.url),
    ['/auth/login', '/auth/reissue', '/auth/logout']
  )
  assert.equal(calls.at(-1).headers.Authorization, 'Bearer new')
  assert.equal(auth.isAuthenticated, false)
  assert.deepEqual(redirects, [{ name: 'login' }])
})

test('로그아웃 401 이후 재발급도 거절되면 로컬 세션을 정리하고 종료한다', async () => {
  await auth.login(credentials)
  respondWith(() => 401)
  await auth.logout()
  assert.deepEqual(
    calls.map((c) => c.url),
    ['/auth/login', '/auth/logout', '/auth/reissue']
  )
  assert.equal(auth.accessToken, null)
  assert.equal(redirects.length, 1)
})

test('로그아웃 전에 재발급이 거절되면 만료된 토큰으로 로그아웃을 요청하지 않는다', async () => {
  respondWith(({ url }) => (url === '/auth/login' ? { ...token, expiresInSeconds: 0, user } : 401))
  await auth.login(credentials)
  await auth.logout()
  assert.deepEqual(
    calls.map((c) => c.url),
    ['/auth/login', '/auth/reissue']
  )
  assert.equal(auth.accessToken, null)
  assert.equal(redirects.length, 1)
})

test('서버가 먼저 만료를 감지하면 새 토큰으로 로그아웃을 한 번 재시도한다', async () => {
  await auth.login(credentials)
  respondWith(({ url, _retry }) => {
    if (url === '/auth/reissue') return token
    return _retry ? null : 401
  })
  await auth.logout()
  assert.deepEqual(
    calls.map((c) => c.url),
    ['/auth/login', '/auth/logout', '/auth/reissue', '/auth/logout']
  )
  assert.equal(calls.at(-1).headers.Authorization, 'Bearer new')
  assert.equal(auth.accessToken, null)
  assert.equal(redirects.length, 1)
})

test('소켓 연결 전 만료 토큰은 공통 재발급을 공유하고 세션 식별자는 토큰 회전으로 바뀌지 않는다', async () => {
  respondWith(() => ({ ...token, expiresInSeconds: 0, accessToken: 'old', user }))
  await auth.login(credentials)
  const revision = auth.sessionRevision
  const pending = Promise.withResolvers()
  respondWith(() => pending.promise)
  const first = auth.ensureAccessToken(),
    second = auth.ensureAccessToken()
  pending.resolve(token)
  assert.deepEqual(await Promise.all([first, second]), ['new', 'new'])
  assert.equal(calls.filter(({ url }) => url === '/auth/reissue').length, 1)
  assert.equal(auth.sessionRevision, revision)
  auth.clearSession()
  assert.equal(auth.sessionRevision, revision + 1)
  assert.equal(await auth.ensureAccessToken(), null)
})

test('소켓 인증 준비 중 세션이 해제되면 이전 토큰을 반환하지 않는다', async () => {
  respondWith(() => ({ ...token, expiresInSeconds: 0, user }))
  await auth.login(credentials)
  const pending = Promise.withResolvers()
  respondWith(() => pending.promise)
  const preparing = auth.ensureAccessToken()
  auth.clearSession()
  pending.resolve(token)
  assert.equal(await preparing, null)
  assert.equal(auth.accessToken, null)
})
