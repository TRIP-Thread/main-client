<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { checkEmail, sendEmailVerification, verifyEmailVerification } from '@/api/auth'
import { getFieldErrors, parseApiError } from '@/utils/error'
import {
  DEFAULT_CODE_EXPIRES_SECONDS,
  DEFAULT_COOLDOWN_SECONDS,
  EMAIL_MAX_LENGTH,
  VERIFICATION_CODE_LENGTH,
  createEmailVerificationState,
  formatCountdown,
  getAuthErrorMessage,
  getRemainingSeconds,
  getRetryAfterSeconds,
  normalizeEmail,
  resetEmailVerificationOnEmailChange,
  sanitizeVerificationCode,
  validateEmail,
  validateVerificationCode,
} from '@/utils/authForm'

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
  purpose: {
    type: String,
    required: true,
    validator: (value) => value === 'SIGNUP' || value === 'PASSWORD_RESET',
  },
  variant: {
    type: String,
    default: 'inline',
    validator: (value) => value === 'inline' || value === 'stepped',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  idPrefix: {
    type: String,
    default: 'auth',
  },
})

const emit = defineEmits(['update:modelValue', 'verified', 'reset', 'step-change'])

const state = ref(createEmailVerificationState(props.modelValue))
const now = ref(Date.now())
const cooldownEndsAtByEmail = new Map()
const cooldownVersion = ref(0)
const sending = ref(false)
const verifying = ref(false)
const emailError = ref('')
const emailDuplicate = ref(false)
const codeError = ref('')
const sendNotice = ref('')
const failedCodeExpiresAt = ref(null)
const sendFailedWithReservation = computed(() => failedCodeExpiresAt.value !== null)

const emailInput = ref(null)
const codeInput = ref(null)

const controller = new AbortController()
let requestSeq = 0
let timerId = null

const emailInputId = computed(() => `${props.idPrefix}-email`)
const emailErrorId = computed(() => `${props.idPrefix}-email-error`)
const emailStatusId = computed(() => `${props.idPrefix}-email-status`)
const codeInputId = computed(() => `${props.idPrefix}-verification-code`)
const codeErrorId = computed(() => `${props.idPrefix}-verification-code-error`)
const codeHelpId = computed(() => `${props.idPrefix}-verification-code-help`)

const isSent = computed(() => state.value.status === 'sent')
const isVerified = computed(
  () => state.value.status === 'verified' && Boolean(state.value.verificationToken)
)
const activeCooldownKey = computed(() => {
  const email = isSent.value ? state.value.requestedEmail : normalizeEmail(state.value.email)
  return email.toLowerCase()
})

const cooldownRemaining = computed(() => {
  void cooldownVersion.value
  const endsAt = cooldownEndsAtByEmail.get(activeCooldownKey.value)
  return endsAt ? getRemainingSeconds(endsAt, now.value) : 0
})

const codeRemaining = computed(() =>
  isSent.value ? getRemainingSeconds(state.value.codeExpiresAt, now.value) : 0
)

const isCodeExpired = computed(
  () => isSent.value && state.value.codeExpiresAt !== null && codeRemaining.value === 0
)

const emailDescribedBy = computed(() => {
  if (emailError.value) return emailErrorId.value
  if (isVerified.value) return emailStatusId.value
  return undefined
})

const codeDescribedBy = computed(() => {
  const ids = [codeHelpId.value]
  if (codeError.value) ids.push(codeErrorId.value)
  return ids.join(' ')
})

const sendButtonDisabled = computed(
  () =>
    props.disabled ||
    sending.value ||
    verifying.value ||
    isVerified.value ||
    cooldownRemaining.value > 0
)

const verifyButtonDisabled = computed(
  () =>
    props.disabled ||
    verifying.value ||
    sending.value ||
    state.value.attemptsExceeded ||
    isCodeExpired.value
)

const inlineSendButtonLabel = computed(() => {
  if (sending.value) return '발송 중…'
  if (isVerified.value) return '인증 완료'
  if (cooldownRemaining.value > 0) return `${cooldownRemaining.value}초 후`
  if (isSent.value) return '재발송'
  return '인증 요청'
})

const inlineSendButtonAriaLabel = computed(() => {
  if (cooldownRemaining.value > 0) {
    return `${cooldownRemaining.value}초 후 인증번호 재발송 가능`
  }
  return undefined
})

const steppedSendButtonLabel = computed(() => {
  if (sending.value) return '발송 중…'
  if (cooldownRemaining.value > 0) return `인증번호 발송 (${cooldownRemaining.value}초 후)`
  return '인증번호 발송'
})

const steppedResendButtonLabel = computed(() => {
  if (sending.value) return '발송 중…'
  if (cooldownRemaining.value > 0) return `인증번호 재발송 (${cooldownRemaining.value}초 후)`
  return '인증번호 재발송'
})

function hasActiveTimer() {
  if (isSent.value && state.value.codeExpiresAt && state.value.codeExpiresAt > now.value) {
    return true
  }
  for (const endsAt of cooldownEndsAtByEmail.values()) {
    if (endsAt > now.value) return true
  }
  return false
}

function stopTimer() {
  if (timerId !== null) {
    window.clearInterval(timerId)
    timerId = null
  }
}

function syncClock() {
  now.value = Date.now()
  if (!hasActiveTimer()) {
    stopTimer()
  }
}

function startTimerIfNeeded() {
  now.value = Date.now()
  if (!hasActiveTimer()) {
    stopTimer()
    return
  }
  if (timerId === null) {
    timerId = window.setInterval(syncClock, 1000)
  }
}

function setEmailCooldown(email, seconds) {
  const key = normalizeEmail(email).toLowerCase()
  if (!key) return
  cooldownEndsAtByEmail.set(key, Date.now() + seconds * 1000)
  cooldownVersion.value++
  startTimerIfNeeded()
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
  state.value = createEmailVerificationState('')
})

watch(
  () => props.modelValue,
  (nextEmail) => {
    if (nextEmail === state.value.email) return
    failedCodeExpiresAt.value = null
    const prevStatus = state.value.status
    const hadVerification = prevStatus !== 'idle' || Boolean(state.value.verificationToken)
    state.value = resetEmailVerificationOnEmailChange(state.value, nextEmail)
    if ((hadVerification || sending.value) && state.value.status === 'idle') {
      requestSeq++
      sending.value = false
      verifying.value = false
      codeError.value = ''
      sendNotice.value = ''
      emit('reset')
      if (prevStatus !== 'idle') emit('step-change', 'idle')
    }
    syncClock()
  }
)

function handleEmailInput(event) {
  const nextValue = event.target.value
  const prevStatus = state.value.status
  const hadVerification = prevStatus !== 'idle' || Boolean(state.value.verificationToken)

  state.value = resetEmailVerificationOnEmailChange(state.value, nextValue)
  emit('update:modelValue', nextValue)
  emailError.value = ''
  emailDuplicate.value = false
  codeError.value = ''
  sendNotice.value = ''
  failedCodeExpiresAt.value = null

  if (hadVerification && state.value.status === 'idle') {
    requestSeq++
    sending.value = false
    verifying.value = false
    emit('reset')
    if (prevStatus !== 'idle') emit('step-change', 'idle')
  }
  syncClock()
}

function handleCodeInput(event) {
  const cleaned = sanitizeVerificationCode(event.target.value)
  state.value = { ...state.value, code: cleaned }
  if (event.target.value !== cleaned) {
    event.target.value = cleaned
  }
  codeError.value = ''
}

async function handleSendCode() {
  if (sendButtonDisabled.value) return
  emailError.value = ''
  emailDuplicate.value = false
  codeError.value = ''
  sendNotice.value = ''
  failedCodeExpiresAt.value = null

  const address = normalizeEmail(state.value.email)
  const validationError = validateEmail(address)
  if (validationError) {
    emailError.value = validationError
    await nextTick()
    emailInput.value?.focus()
    return
  }

  if (state.value.email !== address) {
    state.value = { ...state.value, email: address }
    emit('update:modelValue', address)
  }

  const remaining = cooldownRemaining.value
  if (remaining > 0) {
    const cooldownMessage = `인증번호는 ${remaining}초 후에 다시 요청할 수 있어요.`
    if (props.variant === 'stepped' && isSent.value) {
      codeError.value = cooldownMessage
    } else {
      emailError.value = cooldownMessage
    }
    return
  }

  const isResend = isSent.value && state.value.requestedEmail === address
  const seq = ++requestSeq
  sending.value = true
  let requestedAt

  try {
    if (props.purpose === 'SIGNUP' && !isResend) {
      const checkResult = await checkEmail(address, { signal: controller.signal })
      if (controller.signal.aborted || seq !== requestSeq) return
      if (checkResult?.available === false) {
        emailDuplicate.value = true
        emailError.value =
          '이미 가입된 이메일이에요. 기존 계정으로 로그인하거나 비밀번호를 찾아 주세요.'
        await nextTick()
        emailInput.value?.focus()
        return
      }
    }

    requestedAt = Date.now()
    const result = await sendEmailVerification(
      { email: address, purpose: props.purpose },
      { signal: controller.signal }
    )
    if (controller.signal.aborted || seq !== requestSeq) return

    const expiresSeconds =
      Number(result?.expiresInSeconds) > 0 ? result.expiresInSeconds : DEFAULT_CODE_EXPIRES_SECONDS
    const cooldownSeconds =
      Number(result?.cooldownSeconds) > 0 ? result.cooldownSeconds : DEFAULT_COOLDOWN_SECONDS

    setEmailCooldown(address, cooldownSeconds)
    state.value = {
      email: address,
      requestedEmail: address,
      code: '',
      status: 'sent',
      verificationToken: '',
      verifiedAt: null,
      codeExpiresAt: requestedAt + expiresSeconds * 1000,
      attemptsExceeded: false,
    }
    sendNotice.value = isResend
      ? '인증번호를 다시 발송했어요. 새로 받은 6자리 번호를 입력해 주세요.'
      : '인증번호를 발송했어요. 메일함을 확인해 주세요.'
    startTimerIfNeeded()
    emit('step-change', 'sent')
    await nextTick()
    codeInput.value?.focus()
  } catch (error) {
    if (controller.signal.aborted || error?.code === 'ERR_CANCELED' || seq !== requestSeq) return
    const parsed = parseApiError(error)
    const fieldErrors = getFieldErrors(error)
    const friendly = getAuthErrorMessage(error, {
      purpose: props.purpose,
      fallback: '인증번호를 발송하지 못했어요. 잠시 후 다시 시도해 주세요.',
    })

    if (parsed.code === 'AUTH_EMAIL_ALREADY_EXISTS') {
      emailDuplicate.value = true
      emailError.value = friendly
    } else if (parsed.code === 'AUTH_EMAIL_COOLDOWN') {
      const retryAfter = getRetryAfterSeconds(error, DEFAULT_COOLDOWN_SECONDS)
      setEmailCooldown(address, retryAfter)
      if (props.variant === 'stepped' && isSent.value) {
        codeError.value = friendly
      } else {
        emailError.value = friendly
      }
    } else if (parsed.code === 'AUTH_EMAIL_SEND_FAILED' && requestedAt !== undefined) {
      setEmailCooldown(address, DEFAULT_COOLDOWN_SECONDS)
      failedCodeExpiresAt.value = requestedAt + DEFAULT_CODE_EXPIRES_SECONDS * 1000
      if (isSent.value && state.value.requestedEmail === address) {
        state.value = {
          ...state.value,
          code: '',
          codeExpiresAt: failedCodeExpiresAt.value,
          attemptsExceeded: false,
        }
        startTimerIfNeeded()
      }
      if (props.variant === 'stepped' && isSent.value) {
        codeError.value = friendly
      } else {
        emailError.value = friendly
      }
    } else {
      const targetMessage = fieldErrors.email || friendly
      if (props.variant === 'stepped' && isSent.value) {
        codeError.value = targetMessage
      } else {
        emailError.value = targetMessage
      }
    }

    await nextTick()
    if (props.variant === 'stepped' && isSent.value) {
      codeInput.value?.focus()
    } else {
      emailInput.value?.focus()
    }
  } finally {
    if (!controller.signal.aborted && seq === requestSeq) {
      sending.value = false
    }
  }
}

async function openManualCodeEntry() {
  const address = normalizeEmail(state.value.email)
  const expiresAt = failedCodeExpiresAt.value
  if (!address || !expiresAt || validateEmail(address)) return
  emailError.value = ''
  codeError.value = ''
  failedCodeExpiresAt.value = null
  if (Date.now() >= expiresAt) {
    const message = '인증번호가 만료됐어요. 새 인증번호를 요청해 주세요.'
    if (isSent.value) codeError.value = message
    else emailError.value = message
    return
  }
  state.value = {
    email: address,
    requestedEmail: address,
    code: '',
    status: 'sent',
    verificationToken: '',
    verifiedAt: null,
    codeExpiresAt: expiresAt,
    attemptsExceeded: false,
  }
  sendNotice.value = '메일로 받은 6자리 인증번호를 입력해 주세요.'
  startTimerIfNeeded()
  emit('step-change', 'sent')
  await nextTick()
  codeInput.value?.focus()
}

async function handleVerifyCode() {
  if (verifyButtonDisabled.value) return
  codeError.value = ''

  const codeValidation = validateVerificationCode(state.value.code)
  if (codeValidation) {
    codeError.value = codeValidation
    await nextTick()
    codeInput.value?.focus()
    return
  }

  const targetEmail = state.value.requestedEmail || normalizeEmail(state.value.email)
  const seq = requestSeq
  verifying.value = true

  try {
    const result = await verifyEmailVerification(
      { email: targetEmail, purpose: props.purpose, code: state.value.code },
      { signal: controller.signal }
    )
    if (controller.signal.aborted || seq !== requestSeq) return
    if (
      !result?.verified ||
      typeof result?.verificationToken !== 'string' ||
      !result.verificationToken
    ) {
      codeError.value = '인증 결과를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
      await nextTick()
      codeInput.value?.focus()
      return
    }

    const verifiedAt = Date.now()
    state.value = {
      ...state.value,
      email: targetEmail,
      requestedEmail: targetEmail,
      status: 'verified',
      verificationToken: result.verificationToken,
      verifiedAt,
      codeExpiresAt: null,
      attemptsExceeded: false,
    }
    sendNotice.value = ''
    codeError.value = ''
    emailError.value = ''
    emailDuplicate.value = false
    failedCodeExpiresAt.value = null
    syncClock()
    emit('step-change', 'verified')
    emit('verified', {
      email: targetEmail,
      verificationToken: result.verificationToken,
      verifiedAt,
    })
  } catch (error) {
    if (controller.signal.aborted || error?.code === 'ERR_CANCELED' || seq !== requestSeq) return
    const parsed = parseApiError(error)
    const fieldErrors = getFieldErrors(error)
    const friendly = getAuthErrorMessage(error, {
      purpose: props.purpose,
      fallback: '인증번호를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.',
    })

    if (parsed.code === 'AUTH_EMAIL_CODE_ATTEMPTS_EXCEEDED') {
      state.value = { ...state.value, attemptsExceeded: true }
      codeError.value = friendly
    } else if (parsed.code === 'AUTH_EMAIL_CODE_EXPIRED') {
      state.value = { ...state.value, codeExpiresAt: Date.now() }
      codeError.value = friendly
    } else {
      codeError.value = fieldErrors.code || fieldErrors.email || friendly
    }
    await nextTick()
    codeInput.value?.focus()
  } finally {
    if (!controller.signal.aborted && seq === requestSeq) {
      verifying.value = false
    }
  }
}

async function handleChangeEmailFromStepped() {
  resetVerification({ keepEmail: true })
  await nextTick()
  emailInput.value?.focus()
}

function resetVerification({ keepEmail = true } = {}) {
  const prevStatus = state.value.status
  const hadVerification = prevStatus !== 'idle' || Boolean(state.value.verificationToken)
  const nextEmail = keepEmail ? state.value.email : ''

  requestSeq++
  sending.value = false
  verifying.value = false
  state.value = createEmailVerificationState(nextEmail)
  emailError.value = ''
  emailDuplicate.value = false
  codeError.value = ''
  sendNotice.value = ''
  failedCodeExpiresAt.value = null

  if (!keepEmail) {
    emit('update:modelValue', '')
  }
  if (hadVerification) {
    emit('reset')
  }
  if (prevStatus !== 'idle') {
    emit('step-change', 'idle')
  }
  syncClock()
}

function setExternalError(message, { duplicate = false } = {}) {
  emailError.value = message || ''
  emailDuplicate.value = Boolean(duplicate)
}

async function focusEmail() {
  await nextTick()
  emailInput.value?.focus()
}

defineExpose({
  resetVerification,
  setExternalError,
  focusEmail,
})
</script>

<template>
  <div class="space-y-4">
    <!-- Inline mode (SignupView: 01b ~ 01g) -->
    <template v-if="variant === 'inline'">
      <div>
        <label :for="emailInputId" class="block text-[0.8125rem] font-bold text-muted">
          이메일
        </label>
        <div class="mt-1.5 flex items-center gap-2">
          <input
            :id="emailInputId"
            ref="emailInput"
            :value="state.email"
            type="email"
            name="email"
            autocomplete="email"
            autocapitalize="none"
            spellcheck="false"
            placeholder="이메일을 입력해 주세요"
            required
            :maxlength="EMAIL_MAX_LENGTH"
            :disabled="disabled || sending || verifying"
            :aria-invalid="Boolean(emailError)"
            :aria-describedby="emailDescribedBy"
            class="h-[3.375rem] min-w-0 flex-1 rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
            @input="handleEmailInput"
            @keydown.enter.prevent="handleSendCode"
          />
          <button
            type="button"
            :disabled="sendButtonDisabled"
            :aria-label="inlineSendButtonAriaLabel"
            class="h-[3.375rem] min-w-[5.75rem] shrink-0 rounded-control bg-brand-soft px-3.5 text-sm font-bold whitespace-nowrap text-brand hover:bg-brand-soft/80 disabled:bg-border disabled:text-muted"
            @click="handleSendCode"
          >
            {{ inlineSendButtonLabel }}
          </button>
        </div>

        <p v-if="emailError" :id="emailErrorId" role="alert" class="mt-2 text-sm text-danger">
          {{ emailError }}
        </p>

        <div
          v-if="emailDuplicate && purpose === 'SIGNUP'"
          class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption font-bold text-brand"
        >
          <RouterLink class="inline-flex min-h-8 items-center hover:underline" to="/login">
            로그인하기
          </RouterLink>
          <RouterLink class="inline-flex min-h-8 items-center hover:underline" to="/password-reset">
            비밀번호 찾기
          </RouterLink>
        </div>

        <button
          v-if="sendFailedWithReservation && !isSent"
          type="button"
          class="mt-1.5 inline-flex min-h-9 items-center text-caption font-bold text-brand hover:underline"
          @click="openManualCodeEntry"
        >
          메일을 받으셨나요? 인증번호 직접 입력
        </button>

        <p
          v-if="isVerified && !emailError"
          :id="emailStatusId"
          role="status"
          class="mt-2 text-caption font-medium text-success"
        >
          이메일 인증이 완료되었어요.
        </p>
      </div>

      <div v-if="isSent" class="space-y-1.5">
        <label :for="codeInputId" class="block text-[0.8125rem] font-bold text-muted">
          인증번호
        </label>
        <div class="flex items-center gap-2">
          <input
            :id="codeInputId"
            ref="codeInput"
            :value="state.code"
            type="text"
            name="verificationCode"
            inputmode="numeric"
            autocomplete="one-time-code"
            placeholder="6자리 인증번호"
            :maxlength="VERIFICATION_CODE_LENGTH"
            :disabled="disabled || verifying || state.attemptsExceeded"
            :aria-invalid="Boolean(codeError)"
            :aria-describedby="codeDescribedBy"
            class="h-[3.375rem] min-w-0 flex-1 rounded-control bg-canvas px-4 tracking-widest placeholder:tracking-normal placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
            @input="handleCodeInput"
            @keydown.enter.prevent="handleVerifyCode"
          />
          <button
            type="button"
            :disabled="verifyButtonDisabled"
            class="h-[3.375rem] min-w-[5.75rem] shrink-0 rounded-control bg-brand-soft px-3.5 text-sm font-bold whitespace-nowrap text-brand hover:bg-brand-soft/80 disabled:bg-border disabled:text-muted"
            @click="handleVerifyCode"
          >
            {{ verifying ? '확인 중…' : '확인' }}
          </button>
        </div>

        <p
          :id="codeHelpId"
          class="text-caption font-medium"
          :class="isCodeExpired ? 'text-danger' : 'text-brand'"
        >
          <template v-if="isCodeExpired">
            인증 시간이 만료되었어요. 인증번호를 다시 발송해 주세요.
          </template>
          <template v-else>
            {{ sendNotice || '인증번호를 발송했어요.' }} 남은 시간
            <span class="tabular-nums">{{ formatCountdown(codeRemaining) }}</span>
          </template>
        </p>
        <p v-if="cooldownRemaining > 0" class="text-caption text-muted">
          재발송은 <span class="tabular-nums">{{ cooldownRemaining }}초</span> 후에 다시 요청할 수
          있어요.
        </p>
        <p v-if="codeError" :id="codeErrorId" role="alert" class="text-sm text-danger">
          {{ codeError }}
        </p>
      </div>
    </template>

    <!-- Stepped mode (PasswordResetView: PW1 -> PW2) -->
    <template v-else>
      <div v-if="!isSent" class="space-y-4">
        <div>
          <label :for="emailInputId" class="block text-[0.8125rem] font-bold text-muted">
            이메일
          </label>
          <input
            :id="emailInputId"
            ref="emailInput"
            :value="state.email"
            type="email"
            name="email"
            autocomplete="email"
            autocapitalize="none"
            spellcheck="false"
            placeholder="traveler@example.com"
            required
            :maxlength="EMAIL_MAX_LENGTH"
            :disabled="disabled || sending || verifying"
            :aria-invalid="Boolean(emailError)"
            :aria-describedby="emailDescribedBy"
            class="mt-1.5 h-[3.375rem] w-full rounded-control bg-canvas px-4 placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
            @input="handleEmailInput"
            @keydown.enter.prevent="handleSendCode"
          />
          <p v-if="emailError" :id="emailErrorId" role="alert" class="mt-2 text-sm text-danger">
            {{ emailError }}
          </p>
          <button
            v-if="sendFailedWithReservation"
            type="button"
            class="mt-1.5 inline-flex min-h-9 items-center text-caption font-bold text-brand hover:underline"
            @click="openManualCodeEntry"
          >
            메일을 받으셨나요? 인증번호 직접 입력
          </button>
        </div>

        <button
          type="button"
          :disabled="sendButtonDisabled"
          class="min-h-12 w-full rounded-control bg-brand text-body font-bold text-white hover:bg-brand-hover disabled:bg-border disabled:text-muted"
          @click="handleSendCode"
        >
          {{ steppedSendButtonLabel }}
        </button>
      </div>

      <div v-else class="space-y-4">
        <div class="flex items-center justify-between gap-3 rounded-control bg-canvas px-4 py-3">
          <div class="min-w-0">
            <p class="text-caption text-muted">인증 이메일</p>
            <p class="truncate text-sm font-bold text-ink">{{ state.requestedEmail }}</p>
          </div>
          <button
            type="button"
            :disabled="disabled || sending || verifying"
            class="inline-flex min-h-9 shrink-0 items-center rounded-control px-2.5 text-caption font-bold text-brand hover:bg-brand-soft disabled:text-muted"
            @click="handleChangeEmailFromStepped"
          >
            이메일 변경
          </button>
        </div>

        <div>
          <label :for="codeInputId" class="block text-[0.8125rem] font-bold text-muted">
            인증번호
          </label>
          <div class="mt-1.5 flex items-center gap-2">
            <input
              :id="codeInputId"
              ref="codeInput"
              :value="state.code"
              type="text"
              name="verificationCode"
              inputmode="numeric"
              autocomplete="one-time-code"
              placeholder="000000"
              :maxlength="VERIFICATION_CODE_LENGTH"
              :disabled="disabled || verifying || state.attemptsExceeded"
              :aria-invalid="Boolean(codeError)"
              :aria-describedby="codeDescribedBy"
              class="h-[3.375rem] min-w-0 flex-1 rounded-control bg-canvas px-4 tracking-widest placeholder:tracking-normal placeholder:text-sm placeholder:text-muted aria-invalid:ring-1 aria-invalid:ring-danger disabled:opacity-65"
              @input="handleCodeInput"
              @keydown.enter.prevent="handleVerifyCode"
            />
            <button
              type="button"
              :disabled="verifyButtonDisabled"
              class="h-[3.375rem] min-w-[5.75rem] shrink-0 rounded-control bg-brand-soft px-3.5 text-sm font-bold whitespace-nowrap text-brand hover:bg-brand-soft/80 disabled:bg-border disabled:text-muted"
              @click="handleVerifyCode"
            >
              {{ verifying ? '확인 중…' : '확인' }}
            </button>
          </div>

          <p
            :id="codeHelpId"
            class="mt-2 text-caption font-medium"
            :class="isCodeExpired ? 'text-danger' : 'text-brand'"
          >
            <template v-if="isCodeExpired">
              인증 시간이 만료되었어요. 인증번호를 다시 발송해 주세요.
            </template>
            <template v-else>
              남은 시간 <span class="tabular-nums">{{ formatCountdown(codeRemaining) }}</span>
              <template v-if="sendNotice"> · {{ sendNotice }}</template>
            </template>
          </p>

          <p v-if="codeError" :id="codeErrorId" role="alert" class="mt-2 text-sm text-danger">
            {{ codeError }}
          </p>
        </div>

        <button
          type="button"
          :disabled="sendButtonDisabled"
          class="inline-flex min-h-11 w-full items-center justify-center rounded-control text-sm font-bold text-brand hover:bg-brand-soft/60 disabled:text-muted"
          @click="handleSendCode"
        >
          {{ steppedResendButtonLabel }}
        </button>
      </div>
    </template>
  </div>
</template>
