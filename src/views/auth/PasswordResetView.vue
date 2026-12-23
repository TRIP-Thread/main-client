<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { resetPassword } from '@/api/auth'
import EmailVerificationStep from '@/components/auth/EmailVerificationStep.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import {
  PASSWORD_MAX_UTF8_BYTES,
  PASSWORD_RESET_WINDOW_SECONDS,
  canSubmitPasswordReset,
  formatCountdown,
  getAuthErrorMessage,
  getRemainingSeconds,
  getUtf8ByteLength,
  validatePassword,
  validatePasswordConfirm,
} from '@/utils/authForm'
import { getFieldErrors, parseApiError } from '@/utils/error'

const step = ref('PW1')
const email = ref('')
const verifiedEmail = ref('')
const verificationToken = ref('')
const resetExpiresAt = ref(null)
const resetExpiredByServer = ref(false)
const now = ref(Date.now())

const newPassword = ref('')
const newPasswordConfirm = ref('')
const passwordTouched = ref(false)
const passwordConfirmTouched = ref(false)
const fieldErrors = ref({})
const formError = ref('')
const submitting = ref(false)

const emailStepRef = ref(null)
const newPasswordInput = ref(null)
const newPasswordConfirmInput = ref(null)
const completionHeading = ref(null)

const controller = new AbortController()
let timerId = null

const resetRemaining = computed(() =>
  step.value === 'PW3' && resetExpiresAt.value
    ? getRemainingSeconds(resetExpiresAt.value, now.value)
    : 0
)

const isResetWindowExpired = computed(
  () =>
    step.value === 'PW3' &&
    (resetExpiredByServer.value || (resetExpiresAt.value !== null && resetRemaining.value === 0))
)

const headerCopy = computed(() => {
  switch (step.value) {
    case 'PW2':
      return {
        title: '인증번호를 입력해 주세요',
        subtitle: '이메일로 보낸 6자리 번호를 확인해 주세요.',
      }
    case 'PW3':
      return {
        title: '새 비밀번호를 설정해 주세요',
        subtitle: '인증이 완료되었어요.',
      }
    default:
      return {
        title: '비밀번호를 잊으셨나요?',
        subtitle: '가입한 이메일로 인증번호를 보내 주세요.',
      }
  }
})

const newPasswordError = computed(() => {
  if (fieldErrors.value.newPassword) return fieldErrors.value.newPassword
  if (getUtf8ByteLength(newPassword.value) > PASSWORD_MAX_UTF8_BYTES) {
    return validatePassword(newPassword.value)
  }
  if (passwordTouched.value) return validatePassword(newPassword.value)
  return ''
})

const newPasswordConfirmError = computed(() => {
  if (fieldErrors.value.newPasswordConfirm) return fieldErrors.value.newPasswordConfirm
  if (passwordConfirmTouched.value || newPasswordConfirm.value.length > 0) {
    return validatePasswordConfirm(newPassword.value, newPasswordConfirm.value)
  }
  return ''
})

const isPasswordValid = computed(() => !validatePassword(newPassword.value))
const isPasswordMatched = computed(
  () =>
    isPasswordValid.value && !validatePasswordConfirm(newPassword.value, newPasswordConfirm.value)
)

const canSubmit = computed(() =>
  canSubmitPasswordReset({
    emailVerified: step.value === 'PW3' && Boolean(verifiedEmail.value),
    verificationToken: verificationToken.value,
    resetExpired: isResetWindowExpired.value,
    newPassword: newPassword.value,
    newPasswordConfirm: newPasswordConfirm.value,
  })
)

const newPasswordDescribedBy = computed(() =>
  newPasswordError.value ? 'reset-password-hint reset-password-error' : 'reset-password-hint'
)

const newPasswordConfirmDescribedBy = computed(() => {
  if (newPasswordConfirmError.value) return 'reset-password-confirm-error'
  if (isPasswordMatched.value) return 'reset-password-confirm-status'
  return undefined
})

function stopTimer() {
  if (timerId !== null) {
    window.clearInterval(timerId)
    timerId = null
  }
}

function syncClock() {
  now.value = Date.now()
  if (step.value === 'PW3' && resetExpiresAt.value && now.value >= resetExpiresAt.value) {
    verificationToken.value = ''
    stopTimer()
  }
}

function startResetWindowTimer() {
  stopTimer()
  now.value = Date.now()
  timerId = window.setInterval(syncClock, 1000)
}

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    syncClock()
  }
}

onMounted(() => {
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onBeforeUnmount(() => {
  controller.abort()
  stopTimer()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
  verificationToken.value = ''
  newPassword.value = ''
  newPasswordConfirm.value = ''
})

function handleVerificationStepChange(nextStatus) {
  if (step.value === 'PW4') return
  if (nextStatus === 'idle') step.value = 'PW1'
  else if (nextStatus === 'sent') step.value = 'PW2'
}

async function handleEmailVerified(payload) {
  verifiedEmail.value = payload.email
  verificationToken.value = payload.verificationToken
  resetExpiresAt.value = payload.verifiedAt + PASSWORD_RESET_WINDOW_SECONDS * 1000
  resetExpiredByServer.value = false
  newPassword.value = ''
  newPasswordConfirm.value = ''
  passwordTouched.value = false
  passwordConfirmTouched.value = false
  fieldErrors.value = {}
  formError.value = ''
  step.value = 'PW3'
  startResetWindowTimer()
  await nextTick()
  newPasswordInput.value?.focus()
}

function handleEmailReset() {
  stopTimer()
  verifiedEmail.value = ''
  verificationToken.value = ''
  resetExpiresAt.value = null
  resetExpiredByServer.value = false
  newPassword.value = ''
  newPasswordConfirm.value = ''
  passwordTouched.value = false
  passwordConfirmTouched.value = false
  fieldErrors.value = {}
  formError.value = ''
}

async function restartEmailVerification() {
  if (submitting.value) return
  handleEmailReset()
  step.value = 'PW1'
  emailStepRef.value?.resetVerification({ keepEmail: true })
  await emailStepRef.value?.focusEmail()
}

function handlePasswordInput() {
  delete fieldErrors.value.newPassword
  delete fieldErrors.value.newPasswordConfirm
  formError.value = ''
}

function handlePasswordConfirmInput() {
  delete fieldErrors.value.newPasswordConfirm
  formError.value = ''
}

async function submitPasswordReset() {
  if (submitting.value || !canSubmit.value) return
  passwordTouched.value = true
  passwordConfirmTouched.value = true
  formError.value = ''
  fieldErrors.value = {}

  const pwError = validatePassword(newPassword.value)
  const confirmError = validatePasswordConfirm(newPassword.value, newPasswordConfirm.value)
  if (pwError || confirmError) {
    fieldErrors.value = {
      ...(pwError ? { newPassword: pwError } : {}),
      ...(confirmError ? { newPasswordConfirm: confirmError } : {}),
    }
    await nextTick()
    if (pwError) newPasswordInput.value?.focus()
    else newPasswordConfirmInput.value?.focus()
    return
  }

  submitting.value = true
  try {
    await resetPassword(
      {
        email: verifiedEmail.value,
        newPassword: newPassword.value,
        newPasswordConfirm: newPasswordConfirm.value,
        verificationToken: verificationToken.value,
      },
      { signal: controller.signal }
    )
    if (controller.signal.aborted) return

    stopTimer()
    verificationToken.value = ''
    newPassword.value = ''
    newPasswordConfirm.value = ''
    step.value = 'PW4'
    await nextTick()
    completionHeading.value?.focus()
  } catch (error) {
    if (controller.signal.aborted || error?.code === 'ERR_CANCELED') return
    const parsed = parseApiError(error)
    const serverFieldErrors = getFieldErrors(error)
    fieldErrors.value = serverFieldErrors
    const friendly = getAuthErrorMessage(error, {
      purpose: 'PASSWORD_RESET',
      fallback: '비밀번호를 변경하지 못했어요. 잠시 후 다시 시도해 주세요.',
    })

    if (parsed.code === 'AUTH_EMAIL_NOT_VERIFIED') {
      stopTimer()
      verificationToken.value = ''
      resetExpiredByServer.value = true
      formError.value = friendly
    } else if (parsed.code === 'USER_NOT_FOUND' || parsed.code === 'AUTH_WITHDRAWN_USER') {
      stopTimer()
      verificationToken.value = ''
      resetExpiredByServer.value = true
      formError.value = friendly
    } else if (parsed.code === 'AUTH_PASSWORD_MISMATCH') {
      fieldErrors.value = { ...serverFieldErrors, newPasswordConfirm: friendly }
      await nextTick()
      newPasswordConfirmInput.value?.focus()
    } else {
      formError.value = friendly
      await nextTick()
      if (serverFieldErrors.newPassword) newPasswordInput.value?.focus()
      else if (serverFieldErrors.newPasswordConfirm) newPasswordConfirmInput.value?.focus()
    }
  } finally {
    if (!controller.signal.aborted) {
      submitting.value = false
    }
  }
}
</script>

<template>
  <AuthLayout>
    <!-- PW4: Completion -->
    <section v-if="step === 'PW4'" aria-labelledby="reset-complete-title" class="mt-8 space-y-5">
      <div role="status" class="rounded-card bg-brand-soft p-6 text-center">
        <h1
          id="reset-complete-title"
          ref="completionHeading"
          tabindex="-1"
          class="text-heading font-bold text-brand"
        >
          비밀번호가 변경되었어요
        </h1>
        <p class="mt-2 text-body text-ink">새 비밀번호로 로그인해 주세요.</p>
      </div>
      <RouterLink
        :to="{ name: 'login' }"
        replace
        class="inline-flex min-h-12 w-full items-center justify-center rounded-control bg-brand text-body font-bold text-white hover:bg-brand-hover"
      >
        로그인
      </RouterLink>
    </section>

    <template v-else>
      <header class="mt-4 text-center">
        <h1 class="text-title leading-tight font-bold tracking-tight">
          {{ headerCopy.title }}
        </h1>
        <p class="mt-3 text-body text-muted">{{ headerCopy.subtitle }}</p>
      </header>

      <div class="mt-8">
        <!-- PW1 & PW2: Email input & 6-digit verification code -->
        <div v-show="step === 'PW1' || step === 'PW2'">
          <EmailVerificationStep
            ref="emailStepRef"
            v-model="email"
            purpose="PASSWORD_RESET"
            variant="stepped"
            id-prefix="reset"
            :disabled="submitting"
            @step-change="handleVerificationStepChange"
            @verified="handleEmailVerified"
            @reset="handleEmailReset"
          />
        </div>

        <!-- PW3: New password setup -->
        <form
          v-if="step === 'PW3'"
          class="space-y-4"
          novalidate
          :aria-busy="submitting"
          @submit.prevent="submitPasswordReset"
        >
          <div class="flex items-center justify-between gap-3 rounded-control bg-canvas px-4 py-3">
            <div class="min-w-0">
              <p class="text-caption text-muted">인증 완료 이메일</p>
              <p class="truncate text-sm font-bold text-ink">{{ verifiedEmail }}</p>
            </div>
            <button
              type="button"
              :disabled="submitting"
              class="inline-flex min-h-9 shrink-0 items-center rounded-control px-2.5 text-caption font-bold text-brand hover:bg-brand-soft disabled:text-muted"
              @click="restartEmailVerification"
            >
              이메일 변경
            </button>
          </div>

          <div
            v-if="isResetWindowExpired"
            role="alert"
            class="space-y-3 rounded-card border border-danger/20 bg-surface p-4"
          >
            <p class="text-sm font-medium text-danger">
              {{
                formError || '인증 유효시간(5분)이 만료되었어요. 이메일 인증을 다시 진행해 주세요.'
              }}
            </p>
            <button
              type="button"
              :disabled="submitting"
              class="min-h-11 w-full rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand-soft/80 disabled:text-muted"
              @click="restartEmailVerification"
            >
              이메일 인증 다시 하기
            </button>
          </div>
          <p
            v-else
            role="status"
            class="rounded-control bg-brand-soft px-4 py-3 text-caption font-medium text-brand"
          >
            최초 인증 완료 후 5분 안에 변경을 마쳐 주세요. 남은 시간
            <span class="font-bold tabular-nums">{{ formatCountdown(resetRemaining) }}</span>
          </p>

          <div>
            <label for="reset-password" class="block text-[0.8125rem] font-bold text-muted">
              새 비밀번호
            </label>
            <input
              id="reset-password"
              ref="newPasswordInput"
              v-model="newPassword"
              type="password"
              name="newPassword"
              autocomplete="new-password"
              placeholder="새 비밀번호를 입력해 주세요"
              required
              :disabled="submitting || isResetWindowExpired"
              :aria-invalid="Boolean(newPasswordError)"
              :aria-describedby="newPasswordDescribedBy"
              class="mt-1.5 h-[3.375rem] w-full rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
              @input="handlePasswordInput"
              @blur="passwordTouched = true"
            />
            <p id="reset-password-hint" class="mt-1.5 text-caption text-muted">
              최소 8자 이상 입력해 주세요 (UTF-8 기준 최대 72바이트).
            </p>
            <p
              v-if="newPasswordError"
              id="reset-password-error"
              role="alert"
              class="mt-1.5 text-sm text-danger"
            >
              {{ newPasswordError }}
            </p>
          </div>

          <div>
            <label for="reset-password-confirm" class="block text-[0.8125rem] font-bold text-muted">
              비밀번호 확인
            </label>
            <input
              id="reset-password-confirm"
              ref="newPasswordConfirmInput"
              v-model="newPasswordConfirm"
              type="password"
              name="newPasswordConfirm"
              autocomplete="new-password"
              placeholder="한 번 더 입력해 주세요"
              required
              :disabled="submitting || isResetWindowExpired"
              :aria-invalid="Boolean(newPasswordConfirmError)"
              :aria-describedby="newPasswordConfirmDescribedBy"
              class="mt-1.5 h-[3.375rem] w-full rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
              @input="handlePasswordConfirmInput"
              @blur="passwordConfirmTouched = true"
            />
            <p
              v-if="newPasswordConfirmError"
              id="reset-password-confirm-error"
              role="alert"
              class="mt-2 text-sm text-danger"
            >
              {{ newPasswordConfirmError }}
            </p>
            <p
              v-else-if="isPasswordMatched"
              id="reset-password-confirm-status"
              class="mt-1.5 text-caption font-medium text-success"
            >
              비밀번호가 일치해요.
            </p>
          </div>

          <p v-if="formError && !isResetWindowExpired" role="alert" class="text-sm text-danger">
            {{ formError }}
          </p>

          <button
            type="submit"
            :disabled="submitting || !canSubmit"
            class="min-h-12 w-full rounded-control bg-brand text-body font-bold text-white hover:bg-brand-hover disabled:bg-border disabled:text-muted"
          >
            {{ submitting ? '변경 중…' : '비밀번호 변경' }}
          </button>
        </form>
      </div>

      <nav aria-label="로그인으로 돌아가기" class="mt-4 flex justify-center">
        <RouterLink
          class="inline-flex min-h-11 items-center gap-1.5 px-3 text-sm font-bold text-brand hover:underline"
          to="/login"
        >
          <AppIcon name="back" class="size-5" />
          로그인으로 돌아가기
        </RouterLink>
      </nav>
    </template>
  </AuthLayout>
</template>
