<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { checkNickname, signup } from '@/api/auth'
import EmailVerificationStep from '@/components/auth/EmailVerificationStep.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import {
  NICKNAME_MAX_LENGTH,
  PASSWORD_MAX_UTF8_BYTES,
  canSubmitSignup,
  createNicknameCheckState,
  getAuthErrorMessage,
  getUtf8ByteLength,
  normalizeNickname,
  resetNicknameCheckOnChange,
  validateNickname,
  validatePassword,
  validatePasswordConfirm,
} from '@/utils/authForm'
import { getFieldErrors, parseApiError } from '@/utils/error'

const email = ref('')
const emailVerified = ref(false)
const verifiedEmail = ref('')
const verificationToken = ref('')

const nicknameState = ref(createNicknameCheckState())
const checkingNickname = ref(false)
const nicknameError = ref('')

const password = ref('')
const passwordConfirm = ref('')
const passwordTouched = ref(false)
const passwordConfirmTouched = ref(false)
const fieldErrors = ref({})
const formError = ref('')
const submitting = ref(false)
const completedUser = ref(null)

const emailStepRef = ref(null)
const nicknameInput = ref(null)
const passwordInput = ref(null)
const passwordConfirmInput = ref(null)
const completionHeading = ref(null)

const controller = new AbortController()
let nicknameCheckSeq = 0

onBeforeUnmount(() => {
  controller.abort()
  verificationToken.value = ''
  password.value = ''
  passwordConfirm.value = ''
})

const isNicknameVerified = computed(
  () =>
    nicknameState.value.status === 'available' &&
    Boolean(nicknameState.value.checkedNickname) &&
    nicknameState.value.nickname === nicknameState.value.checkedNickname
)

const passwordError = computed(() => {
  if (fieldErrors.value.password) return fieldErrors.value.password
  if (getUtf8ByteLength(password.value) > PASSWORD_MAX_UTF8_BYTES) {
    return validatePassword(password.value)
  }
  if (passwordTouched.value) return validatePassword(password.value)
  return ''
})

const passwordConfirmError = computed(() => {
  if (fieldErrors.value.passwordConfirm) return fieldErrors.value.passwordConfirm
  if (passwordConfirmTouched.value || passwordConfirm.value.length > 0) {
    return validatePasswordConfirm(password.value, passwordConfirm.value)
  }
  return ''
})

const isPasswordValid = computed(() => !validatePassword(password.value))
const isPasswordMatched = computed(
  () => isPasswordValid.value && !validatePasswordConfirm(password.value, passwordConfirm.value)
)

const canSubmit = computed(() =>
  canSubmitSignup({
    emailVerified: emailVerified.value,
    verificationToken: verificationToken.value,
    nicknameAvailable: isNicknameVerified.value,
    checkedNickname: nicknameState.value.checkedNickname,
    nickname: nicknameState.value.nickname,
    password: password.value,
    passwordConfirm: passwordConfirm.value,
  })
)

const nicknameDescribedBy = computed(() => {
  if (nicknameError.value) return 'signup-nickname-error'
  if (isNicknameVerified.value) return 'signup-nickname-status'
  return undefined
})

const passwordDescribedBy = computed(() =>
  passwordError.value ? 'signup-password-hint signup-password-error' : 'signup-password-hint'
)

const passwordConfirmDescribedBy = computed(() => {
  if (passwordConfirmError.value) return 'signup-password-confirm-error'
  if (isPasswordMatched.value) return 'signup-password-confirm-status'
  return undefined
})

function handleEmailVerified(payload) {
  emailVerified.value = true
  verifiedEmail.value = payload.email
  verificationToken.value = payload.verificationToken
  formError.value = ''
  delete fieldErrors.value.email
}

function handleEmailReset() {
  emailVerified.value = false
  verifiedEmail.value = ''
  verificationToken.value = ''
  formError.value = ''
  delete fieldErrors.value.email
}

function handleNicknameInput(event) {
  const nextValue = event.target.value
  const prevChecked = nicknameState.value.checkedNickname
  nicknameState.value = resetNicknameCheckOnChange(nicknameState.value, nextValue)
  if (nextValue !== prevChecked) {
    nicknameCheckSeq++
    checkingNickname.value = false
  }
  nicknameError.value = ''
  delete fieldErrors.value.nickname
  formError.value = ''
}

async function handleCheckNickname() {
  if (checkingNickname.value || submitting.value || isNicknameVerified.value) return
  nicknameError.value = ''
  delete fieldErrors.value.nickname
  formError.value = ''

  const trimmed = normalizeNickname(nicknameState.value.nickname)
  const validationError = validateNickname(trimmed)
  if (validationError) {
    nicknameError.value = validationError
    await nextTick()
    nicknameInput.value?.focus()
    return
  }

  nicknameState.value = { ...nicknameState.value, nickname: trimmed }
  const seq = ++nicknameCheckSeq
  checkingNickname.value = true

  try {
    const result = await checkNickname(trimmed, { signal: controller.signal })
    if (controller.signal.aborted || seq !== nicknameCheckSeq) return
    if (result?.available) {
      nicknameState.value = {
        nickname: trimmed,
        checkedNickname: trimmed,
        status: 'available',
      }
      nicknameError.value = ''
    } else {
      nicknameState.value = {
        nickname: trimmed,
        checkedNickname: '',
        status: 'duplicate',
      }
      nicknameError.value = '이미 사용 중인 닉네임이에요. 다른 닉네임을 입력해 주세요.'
      await nextTick()
      nicknameInput.value?.focus()
    }
  } catch (error) {
    if (controller.signal.aborted || error?.code === 'ERR_CANCELED' || seq !== nicknameCheckSeq) {
      return
    }
    const serverFieldErrors = getFieldErrors(error)
    nicknameError.value =
      serverFieldErrors.nickname ||
      getAuthErrorMessage(error, {
        purpose: 'SIGNUP',
        fallback: '닉네임을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',
      })
    await nextTick()
    nicknameInput.value?.focus()
  } finally {
    if (!controller.signal.aborted && seq === nicknameCheckSeq) {
      checkingNickname.value = false
    }
  }
}

function handlePasswordInput() {
  delete fieldErrors.value.password
  delete fieldErrors.value.passwordConfirm
  formError.value = ''
}

function handlePasswordConfirmInput() {
  delete fieldErrors.value.passwordConfirm
  formError.value = ''
}

async function focusFirstInvalidField() {
  await nextTick()
  if (nicknameError.value) nicknameInput.value?.focus()
  else if (passwordError.value) passwordInput.value?.focus()
  else if (passwordConfirmError.value) passwordConfirmInput.value?.focus()
}

async function submitSignup() {
  if (submitting.value || !canSubmit.value) return
  passwordTouched.value = true
  passwordConfirmTouched.value = true
  formError.value = ''
  fieldErrors.value = {}

  const pwError = validatePassword(password.value)
  const confirmError = validatePasswordConfirm(password.value, passwordConfirm.value)
  if (pwError || confirmError) {
    fieldErrors.value = {
      ...(pwError ? { password: pwError } : {}),
      ...(confirmError ? { passwordConfirm: confirmError } : {}),
    }
    await focusFirstInvalidField()
    return
  }

  submitting.value = true
  try {
    const created = await signup(
      {
        email: verifiedEmail.value,
        password: password.value,
        passwordConfirm: passwordConfirm.value,
        nickname: nicknameState.value.checkedNickname,
        verificationToken: verificationToken.value,
      },
      { signal: controller.signal }
    )
    if (controller.signal.aborted) return

    const finalEmail = created?.email || verifiedEmail.value
    const finalNickname = created?.nickname || nicknameState.value.checkedNickname
    password.value = ''
    passwordConfirm.value = ''
    verificationToken.value = ''
    completedUser.value = { email: finalEmail, nickname: finalNickname }
    await nextTick()
    completionHeading.value?.focus()
  } catch (error) {
    if (controller.signal.aborted || error?.code === 'ERR_CANCELED') return
    const parsed = parseApiError(error)
    const serverFieldErrors = getFieldErrors(error)
    fieldErrors.value = serverFieldErrors
    const friendly = getAuthErrorMessage(error, {
      purpose: 'SIGNUP',
      fallback: '회원가입을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.',
    })

    if (parsed.code === 'AUTH_EMAIL_ALREADY_EXISTS') {
      emailStepRef.value?.resetVerification({ keepEmail: true })
      emailStepRef.value?.setExternalError(friendly, { duplicate: true })
      await emailStepRef.value?.focusEmail()
    } else if (parsed.code === 'AUTH_EMAIL_NOT_VERIFIED') {
      emailStepRef.value?.resetVerification({ keepEmail: true })
      emailStepRef.value?.setExternalError(friendly)
      await emailStepRef.value?.focusEmail()
    } else if (parsed.code === 'USER_NICKNAME_ALREADY_EXISTS') {
      nicknameState.value = {
        nickname: nicknameState.value.nickname,
        checkedNickname: '',
        status: 'duplicate',
      }
      nicknameError.value = friendly
      await nextTick()
      nicknameInput.value?.focus()
    } else if (parsed.code === 'AUTH_PASSWORD_MISMATCH') {
      fieldErrors.value = { ...serverFieldErrors, passwordConfirm: friendly }
      await nextTick()
      passwordConfirmInput.value?.focus()
    } else {
      if (serverFieldErrors.email) {
        emailStepRef.value?.setExternalError(serverFieldErrors.email)
      }
      if (serverFieldErrors.nickname) {
        nicknameError.value = serverFieldErrors.nickname
      }
      formError.value = friendly
      if (serverFieldErrors.email) {
        await emailStepRef.value?.focusEmail()
      } else {
        await focusFirstInvalidField()
      }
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
    <section v-if="completedUser" aria-labelledby="signup-complete-title" class="mt-8 space-y-5">
      <div role="status" class="rounded-card bg-brand-soft p-6 text-center">
        <h1
          id="signup-complete-title"
          ref="completionHeading"
          tabindex="-1"
          class="text-heading font-bold text-brand"
        >
          회원가입이 완료되었어요
        </h1>
        <p class="mt-2 text-body text-ink">
          {{ completedUser.nickname }}님, 환영해요!<br />가입한 이메일로 로그인해 주세요.
        </p>
        <p class="mt-2 text-caption text-muted">{{ completedUser.email }}</p>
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
          함께 떠날 여행을<br />시작해 볼까요?
        </h1>
        <p class="mt-3 text-body text-muted">여행의 순간을 친구와 이어 보세요.</p>
      </header>

      <form
        class="mt-8 space-y-4"
        novalidate
        :aria-busy="submitting"
        @submit.prevent="submitSignup"
      >
        <EmailVerificationStep
          ref="emailStepRef"
          v-model="email"
          purpose="SIGNUP"
          variant="inline"
          id-prefix="signup"
          :disabled="submitting"
          @verified="handleEmailVerified"
          @reset="handleEmailReset"
        />

        <div>
          <label for="signup-nickname" class="block text-[0.8125rem] font-bold text-muted">
            닉네임
          </label>
          <div class="mt-1.5 flex items-center gap-2">
            <input
              id="signup-nickname"
              ref="nicknameInput"
              :value="nicknameState.nickname"
              type="text"
              name="nickname"
              autocomplete="nickname"
              placeholder="닉네임을 입력해 주세요"
              required
              :maxlength="NICKNAME_MAX_LENGTH"
              :disabled="submitting || checkingNickname"
              :aria-invalid="Boolean(nicknameError)"
              :aria-describedby="nicknameDescribedBy"
              class="h-[3.375rem] min-w-0 flex-1 rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
              @input="handleNicknameInput"
              @keydown.enter.prevent="handleCheckNickname"
            />
            <button
              type="button"
              :disabled="submitting || checkingNickname || isNicknameVerified"
              class="h-[3.375rem] min-w-[5.75rem] shrink-0 rounded-control bg-brand-soft px-3.5 text-sm font-bold whitespace-nowrap text-brand hover:bg-brand-soft/80 disabled:bg-border disabled:text-muted"
              @click="handleCheckNickname"
            >
              {{ checkingNickname ? '확인 중…' : isNicknameVerified ? '확인 완료' : '중복 확인' }}
            </button>
          </div>
          <p
            v-if="nicknameError"
            id="signup-nickname-error"
            role="alert"
            class="mt-2 text-sm text-danger"
          >
            {{ nicknameError }}
          </p>
          <p
            v-else-if="isNicknameVerified"
            id="signup-nickname-status"
            role="status"
            class="mt-2 text-caption font-medium text-success"
          >
            사용할 수 있는 닉네임이에요.
          </p>
        </div>

        <div>
          <label for="signup-password" class="block text-[0.8125rem] font-bold text-muted">
            비밀번호
          </label>
          <input
            id="signup-password"
            ref="passwordInput"
            v-model="password"
            type="password"
            name="password"
            autocomplete="new-password"
            placeholder="비밀번호를 입력해 주세요"
            required
            :disabled="submitting"
            :aria-invalid="Boolean(passwordError)"
            :aria-describedby="passwordDescribedBy"
            class="mt-1.5 h-[3.375rem] w-full rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
            @input="handlePasswordInput"
            @blur="passwordTouched = true"
          />
          <p id="signup-password-hint" class="mt-1.5 text-caption text-muted">
            최소 8자 이상 입력해 주세요 (UTF-8 기준 최대 72바이트).
          </p>
          <p
            v-if="passwordError"
            id="signup-password-error"
            role="alert"
            class="mt-1.5 text-sm text-danger"
          >
            {{ passwordError }}
          </p>
        </div>

        <div>
          <label for="signup-password-confirm" class="block text-[0.8125rem] font-bold text-muted">
            비밀번호 확인
          </label>
          <input
            id="signup-password-confirm"
            ref="passwordConfirmInput"
            v-model="passwordConfirm"
            type="password"
            name="passwordConfirm"
            autocomplete="new-password"
            placeholder="비밀번호를 한 번 더 입력해 주세요"
            required
            :disabled="submitting"
            :aria-invalid="Boolean(passwordConfirmError)"
            :aria-describedby="passwordConfirmDescribedBy"
            class="mt-1.5 h-[3.375rem] w-full rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
            @input="handlePasswordConfirmInput"
            @blur="passwordConfirmTouched = true"
          />
          <p
            v-if="passwordConfirmError"
            id="signup-password-confirm-error"
            role="alert"
            class="mt-2 text-sm text-danger"
          >
            {{ passwordConfirmError }}
          </p>
          <p
            v-else-if="isPasswordMatched"
            id="signup-password-confirm-status"
            class="mt-1.5 text-caption font-medium text-success"
          >
            비밀번호가 일치해요.
          </p>
        </div>

        <p v-if="formError" role="alert" class="text-sm text-danger">{{ formError }}</p>

        <button
          type="submit"
          :disabled="submitting || !canSubmit"
          class="min-h-12 w-full rounded-control bg-brand text-body font-bold text-white hover:bg-brand-hover disabled:bg-border disabled:text-muted"
        >
          {{ submitting ? '가입 중…' : '가입하기' }}
        </button>
      </form>

      <nav
        aria-label="로그인 이동"
        class="mt-4 flex flex-col items-center text-sm font-bold text-brand"
      >
        <div class="flex flex-wrap items-center justify-center gap-x-1.5">
          <span class="text-[0.8125rem] font-normal text-muted">이미 회원이신가요?</span>
          <RouterLink class="inline-flex min-h-11 items-center hover:underline" to="/login">
            로그인
          </RouterLink>
        </div>
      </nav>
    </template>
  </AuthLayout>
</template>
