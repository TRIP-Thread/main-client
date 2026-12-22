import { computed, hasInjectionContext, ref } from 'vue'
import { defineStore } from 'pinia'
import { useRouter } from 'vue-router'
import * as authApi from '../api/auth.js'
import { clearAccessTokenHeader, setAccessTokenHeader, setAuthHandlers } from '../api/axios.js'
import { loginLocation } from '../utils/redirect.js'

export const useAuthStore = defineStore('auth', () => {
  const router = hasInjectionContext() ? useRouter() : null
  const accessToken = ref(null)
  const user = ref(null)
  const initialized = ref(false)
  const sessionRevision = ref(0)
  const isAuthenticated = computed(() => Boolean(accessToken.value && user.value))
  let expiresAt = 0
  let bootstrapPromise
  let refreshPromise
  let logoutPromise
  let generation = 0

  function setUser({ userId, email, nickname, profileImageUrl, role }) {
    if (!userId) throw new Error('사용자 정보를 확인할 수 없어요.')
    user.value = { userId, email, nickname, profileImageUrl, role }
  }

  function setToken({ accessToken: token, expiresInSeconds }) {
    if (typeof token !== 'string' || !token || /\s/.test(token)) {
      throw new Error('인증 정보를 확인할 수 없어요.')
    }
    accessToken.value = token
    expiresAt = Date.now() + expiresInSeconds * 1000
    setAccessTokenHeader(token)
  }

  function clearSession() {
    generation++
    sessionRevision.value++
    refreshPromise = null
    clearAccessTokenHeader()
    accessToken.value = null
    expiresAt = 0
    user.value = null
    initialized.value = true
  }

  function expireSession() {
    clearSession()
    const route = router?.currentRoute.value
    if (route?.matched.length && !route.meta.public) {
      router.replace(loginLocation(route, true))
    }
  }

  // 초기 복원, 보호 API의 401, 로그아웃이 같은 Refresh 쿠키를 공유한다.
  function refreshAccessToken() {
    if (!refreshPromise) {
      const start = generation
      refreshPromise = authApi
        .reissueToken()
        .then((data) => {
          if (generation === start) setToken(data)
        })
        .finally(() => {
          if (generation === start) refreshPromise = null
        })
    }
    return refreshPromise
  }

  setAuthHandlers({ refresh: refreshAccessToken, expire: expireSession })

  async function ensureAccessToken() {
    if (!isAuthenticated.value) return null
    const start = generation
    try {
      if (refreshPromise || Date.now() >= expiresAt) await refreshAccessToken()
      return start === generation ? accessToken.value : null
    } catch (error) {
      if (start === generation) expireSession()
      throw error
    }
  }

  async function restoreUser() {
    const start = generation
    try {
      await refreshAccessToken()
      if (start !== generation) return
      const profile = await authApi.fetchCurrentUser()
      if (start === generation) setUser(profile)
    } catch {
      if (start === generation) clearSession()
    } finally {
      initialized.value = true
    }
  }

  function bootstrapSession() {
    if (initialized.value) return
    bootstrapPromise ??= restoreUser()
    return bootstrapPromise
  }

  async function login(credentials, options) {
    const start = generation
    const data = await authApi.login(credentials, options)
    options?.signal?.throwIfAborted()
    if (start !== generation) return
    clearSession()
    try {
      setToken(data)
      setUser(data.user)
    } catch (error) {
      clearSession()
      throw error
    }
  }

  async function endSession() {
    const start = generation
    if (refreshPromise || !accessToken.value || Date.now() >= expiresAt) {
      try {
        await refreshAccessToken()
      } catch (error) {
        if (generation === start) expireSession()
        if (error.response?.status === 401) return
        throw error
      }
    }
    if (generation !== start) return
    try {
      await authApi.logout()
    } catch (error) {
      // 서버가 먼저 만료를 감지하면 인터셉터가 재발급과 세션 정리를 담당한다.
      if (error.response?.status === 401 && !accessToken.value) return
      throw error
    }
    if (generation === start) {
      clearSession()
      await router?.replace({ name: 'login' })
    }
  }

  function logout() {
    logoutPromise ??= endSession().finally(() => {
      logoutPromise = null
    })
    return logoutPromise
  }

  return {
    accessToken,
    user,
    initialized,
    sessionRevision,
    isAuthenticated,
    bootstrapSession,
    ensureAccessToken,
    login,
    logout,
    setUser,
    clearSession,
  }
})
