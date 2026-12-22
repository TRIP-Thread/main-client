<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { loginForDevelopment } from '@/api/dev-login'
import { useSessionStore } from '@/stores/session'

const router = useRouter()
const session = useSessionStore()
const email = ref('')
const password = ref('')
const isSubmitting = ref(false)
const errorMessage = ref('')
const mockEnabled = import.meta.env.VITE_TRIP_MOCK === 'true'
let controller

async function submitLogin() {
  if (isSubmitting.value || mockEnabled || !email.value.trim() || !password.value) return
  const request = new AbortController()
  controller = request
  isSubmitting.value = true
  errorMessage.value = ''
  session.clear()
  try {
    const user = await loginForDevelopment(
      { email: email.value.trim(), password: password.value },
      { signal: request.signal }
    )
    if (!request.signal.aborted) {
      session.setCurrentUser(user)
      await router.replace({ name: 'chats' })
    }
  } catch (error) {
    if (request.signal.aborted) return
    errorMessage.value =
      error.response?.status === 401
        ? '이메일 또는 비밀번호를 확인해 주세요.'
        : '로그인하지 못했어요. 서버 실행 상태와 입력 정보를 확인해 주세요.'
  } finally {
    password.value = ''
    if (!request.signal.aborted) isSubmitting.value = false
  }
}

onBeforeUnmount(() => {
  controller?.abort()
  password.value = ''
})
</script>

<template>
  <section aria-labelledby="dev-login-title" class="mx-auto max-w-md">
    <p class="text-caption font-bold tracking-widest text-brand">DEVELOPMENT ONLY</p>
    <h2 id="dev-login-title" class="mt-3 text-title font-bold">개발 전용 테스트 로그인</h2>
    <p class="mt-3 text-body leading-relaxed text-muted">
      테스트 계정으로 실제 서버에 로그인하고 채팅을 확인해 보세요. 새로고침하면 다시 로그인해야
      합니다. 두 계정은 서로 다른 브라우저에서 사용하세요.
    </p>
    <p
      v-if="mockEnabled"
      role="alert"
      class="mt-5 rounded-control bg-brand-soft px-4 py-3 text-sm text-brand"
    >
      실제 서버 테스트에는 VITE_TRIP_MOCK=false 설정이 필요해요. 변경 후 개발 서버를 다시 실행해
      주세요.
    </p>
    <form class="mt-8" autocomplete="off" :aria-busy="isSubmitting" @submit.prevent="submitLogin">
      <fieldset :disabled="isSubmitting || mockEnabled" class="space-y-5">
        <legend class="sr-only">테스트 계정 로그인</legend>
        <div>
          <label for="dev-login-email" class="mb-2 block text-sm font-semibold">이메일</label>
          <input
            id="dev-login-email"
            v-model="email"
            type="email"
            name="email"
            required
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            class="block min-h-12 w-full rounded-control border border-border bg-canvas px-4 py-3 disabled:opacity-60"
          />
        </div>
        <div>
          <label for="dev-login-password" class="mb-2 block text-sm font-semibold">비밀번호</label>
          <input
            id="dev-login-password"
            v-model="password"
            type="password"
            name="password"
            required
            autocomplete="off"
            class="block min-h-12 w-full rounded-control border border-border bg-canvas px-4 py-3 disabled:opacity-60"
          />
        </div>
        <button
          type="submit"
          class="flex min-h-12 w-full items-center justify-center rounded-control bg-brand px-5 py-3 font-bold text-white hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60"
        >
          {{ isSubmitting ? '로그인 중이에요…' : '로그인하고 채팅으로 이동' }}
        </button>
      </fieldset>
      <p v-if="isSubmitting" role="status" class="mt-4 text-sm text-muted">
        로그인 정보를 확인하고 있어요.
      </p>
      <p v-if="errorMessage" role="alert" class="mt-4 text-sm text-danger">{{ errorMessage }}</p>
    </form>
  </section>
</template>
