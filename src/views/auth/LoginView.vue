<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppIcon from '@/components/common/AppIcon.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import { useAuthStore } from '@/stores/auth'
import { getErrorMessage, getFieldErrors } from '@/utils/error'
import { safeRedirect } from '@/utils/redirect'

const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const email = ref('')
const password = ref('')
const emailInput = ref(null)
const passwordInput = ref(null)
const submitButton = ref(null)
const errors = ref({})
const message = ref('')
const submitting = ref(false)
const controller = new AbortController()

onBeforeUnmount(() => controller.abort())

function clearError(field) {
  delete errors.value[field]
  message.value = ''
}

async function focusInvalidField() {
  await nextTick()
  if (errors.value.email) emailInput.value?.focus()
  else if (errors.value.password) passwordInput.value?.focus()
  else if (message.value) submitButton.value?.focus()
}

async function submitLogin() {
  if (submitting.value) return
  errors.value = {}
  message.value = ''
  const address = email.value.trim()
  if (!address) errors.value.email = '이메일을 입력해 주세요.'
  else if (emailInput.value.validity.typeMismatch || address.length > 255) {
    errors.value.email = '올바른 이메일 주소를 입력해 주세요.'
  }
  if (!password.value) errors.value.password = '비밀번호를 입력해 주세요.'
  if (Object.keys(errors.value).length) return focusInvalidField()

  submitting.value = true
  try {
    await auth.login({ email: address, password: password.value }, { signal: controller.signal })
    if (!controller.signal.aborted && auth.isAuthenticated) {
      await router.replace(safeRedirect(route.query.redirect))
    }
  } catch (error) {
    if (controller.signal.aborted) return
    errors.value = getFieldErrors(error)
    message.value = getErrorMessage(error, '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.')
  } finally {
    submitting.value = false
  }
  if (!controller.signal.aborted) await focusInvalidField()
}
</script>

<template>
  <AuthLayout>
    <header class="mt-4 text-center">
      <h1 class="text-title leading-tight font-bold tracking-tight">
        지금 트립스레드와<br />여행을 시작하세요!
      </h1>
      <p class="mt-3 text-body text-muted">
        발견한 장소를 공유하고,<br />친구와 함께 여행을 계획해요.
      </p>
    </header>

    <form
      class="mt-[clamp(1.5rem,6dvh,4rem)] space-y-4"
      novalidate
      :aria-busy="submitting"
      @submit.prevent="submitLogin"
    >
      <p
        v-if="route.query.expired === '1' && !message"
        role="status"
        class="rounded-control bg-brand-soft p-3 text-center text-sm text-ink"
      >
        로그인이 필요해요. 다시 로그인한 뒤 이용해 주세요.
      </p>
      <div>
        <label for="email" class="block text-[0.8125rem] font-bold text-muted">이메일</label>
        <input
          id="email"
          ref="emailInput"
          v-model="email"
          type="email"
          name="email"
          autocomplete="username"
          autocapitalize="none"
          spellcheck="false"
          placeholder="이메일을 입력해 주세요"
          required
          maxlength="255"
          :disabled="submitting"
          :aria-invalid="!!errors.email"
          :aria-describedby="errors.email ? 'email-error' : undefined"
          class="mt-1.5 h-[3.375rem] w-full rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger"
          @input="clearError('email')"
        />
        <p v-if="errors.email" id="email-error" class="mt-2 text-sm text-danger">
          {{ errors.email }}
        </p>
      </div>
      <div>
        <label for="password" class="block text-[0.8125rem] font-bold text-muted">비밀번호</label>
        <input
          id="password"
          ref="passwordInput"
          v-model="password"
          type="password"
          name="password"
          autocomplete="current-password"
          placeholder="비밀번호를 입력해 주세요"
          required
          :disabled="submitting"
          :aria-invalid="!!errors.password"
          :aria-describedby="errors.password ? 'password-error' : undefined"
          class="mt-1.5 h-[3.375rem] w-full rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger"
          @input="clearError('password')"
        />
        <p v-if="errors.password" id="password-error" class="mt-2 text-sm text-danger">
          {{ errors.password }}
        </p>
      </div>
      <p v-if="message" role="alert" class="text-sm text-danger">{{ message }}</p>
      <button
        ref="submitButton"
        type="submit"
        :disabled="submitting"
        class="min-h-12 w-full rounded-control bg-brand text-body font-bold text-white hover:bg-brand-hover disabled:bg-border disabled:text-muted"
      >
        {{ submitting ? '로그인 중…' : '로그인' }}
      </button>
    </form>

    <nav
      aria-label="계정 및 공지사항"
      class="mt-3 flex flex-col items-center gap-1 text-sm font-bold text-brand"
    >
      <div class="flex flex-wrap items-center justify-center gap-x-1.5">
        <span class="text-[0.8125rem] font-normal text-muted">아직 회원이 아니신가요?</span>
        <RouterLink class="inline-flex min-h-11 items-center hover:underline" to="/signup"
          >회원가입</RouterLink
        >
      </div>
      <RouterLink
        class="inline-flex min-h-11 items-center px-3 hover:underline"
        to="/password-reset"
        >비밀번호 찾기</RouterLink
      >
      <RouterLink
        class="inline-flex min-h-11 items-center gap-1.5 px-3 hover:underline"
        to="/notices"
      >
        <AppIcon name="bell" class="size-5" />
        공지사항
      </RouterLink>
    </nav>
  </AuthLayout>
</template>
