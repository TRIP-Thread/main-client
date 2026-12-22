<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { withdrawAccount } from '@/api/user'
import AppIcon from '@/components/common/AppIcon.vue'
import AuthLayout from '@/layouts/AuthLayout.vue'
import MainLayout from '@/layouts/MainLayout.vue'
import { useAuthStore } from '@/stores/auth'
import { getFieldErrors, parseApiError } from '@/utils/error'
import { getUserErrorMessage } from '@/utils/userProfile'

const auth = useAuthStore()
const router = useRouter()

const step = ref('guide')
const agreed = ref(false)
const currentPassword = ref('')
const passwordInput = ref(null)
const completedHeading = ref(null)
const passwordError = ref('')
const submitError = ref('')
const isSubmitting = ref(false)
let isActive = true

const withdrawImpacts = [
  {
    title: '참여 중인 여행방 일괄 이탈',
    description: '현재 참여 중인 모든 여행방과 채팅방에서 자동으로 나가게 돼요.',
  },
  {
    title: '마지막 참여 멤버인 여행방 삭제',
    description: '내가 마지막 멤버인 여행방은 탈퇴와 함께 여행방 및 공동 일정이 삭제돼요.',
  },
  {
    title: '작성한 게시물 삭제',
    description: '내가 작성한 모든 게시물은 홈 피드와 프로필에서 더 이상 표시되지 않아요.',
  },
  {
    title: '기존 채팅 및 공유 장소 보존',
    description:
      '이미 보낸 채팅 메시지는 “탈퇴한 사용자”로 표시되며, 채팅방에 공유된 장소 정보는 그대로 유지돼요.',
  },
  {
    title: '이메일 및 닉네임 영구 재사용 불가',
    description:
      '탈퇴한 계정의 이메일로 다시 가입할 수 없으며, 사용하던 닉네임도 영구적으로 재사용할 수 없어요.',
  },
]

async function goToConfirmStep() {
  if (!agreed.value) return
  passwordError.value = ''
  submitError.value = ''
  step.value = 'confirm'
  await nextTick()
  passwordInput.value?.focus()
}

function backToGuideStep() {
  if (isSubmitting.value) return
  currentPassword.value = ''
  passwordError.value = ''
  submitError.value = ''
  step.value = 'guide'
}

function clearPasswordError() {
  passwordError.value = ''
  submitError.value = ''
}

async function submitWithdraw() {
  if (isSubmitting.value || !auth.isAuthenticated) return
  passwordError.value = ''
  submitError.value = ''

  if (!currentPassword.value) {
    passwordError.value = '현재 비밀번호를 입력해 주세요.'
    await nextTick()
    passwordInput.value?.focus()
    return
  }

  const userId = auth.user.userId
  let sessionEnded = false
  // 탈퇴 응답은 화면이 닫힌 뒤 도착해도 요청 당시의 세션에만 적용한다.
  const stopWatchingSession = auth.$subscribe(
    (_, state) => {
      if (!state.accessToken || state.user?.userId !== userId) sessionEnded = true
    },
    { detached: true, flush: 'sync' }
  )
  isSubmitting.value = true
  try {
    await withdrawAccount(currentPassword.value)
    if (sessionEnded) return
    currentPassword.value = ''
    auth.clearSession()
    if (!isActive) {
      if (!router.currentRoute.value.meta.public) await router.replace({ name: 'login' })
      return
    }
    step.value = 'completed'
    await nextTick()
    completedHeading.value?.focus()
  } catch (error) {
    if (!isActive || sessionEnded) return
    const { code } = parseApiError(error)
    const fieldErrors = getFieldErrors(error)
    if (code === 'USER_INVALID_CURRENT_PASSWORD') {
      passwordError.value = getUserErrorMessage(error)
    } else if (fieldErrors.currentPassword) {
      passwordError.value = fieldErrors.currentPassword
    } else {
      submitError.value = getUserErrorMessage(
        error,
        '회원 탈퇴를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    }
    await nextTick()
    passwordInput.value?.focus()
  } finally {
    stopWatchingSession()
    if (isActive) isSubmitting.value = false
  }
}

onBeforeUnmount(() => {
  isActive = false
  currentPassword.value = ''
})
</script>

<template>
  <AuthLayout v-if="step === 'completed'">
    <section
      aria-labelledby="withdraw-completed-title"
      class="mt-8 rounded-card border border-border bg-surface p-6 text-center sm:p-8"
    >
      <span
        class="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand"
      >
        <AppIcon name="check" class="size-7" />
      </span>
      <h1
        id="withdraw-completed-title"
        ref="completedHeading"
        tabindex="-1"
        class="mt-5 text-heading font-bold text-ink"
      >
        회원 탈퇴가 완료되었어요
      </h1>
      <p class="mt-3 text-body leading-relaxed text-muted">
        함께한 여행의 순간을 공유해 주셔서 감사해요.<br />
        계정과 로그인 세션이 안전하게 종료되었어요.
      </p>
      <RouterLink
        :to="{ name: 'login' }"
        replace
        class="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-control bg-brand px-5 text-body font-bold text-white hover:bg-brand-hover"
      >
        로그인 화면으로
      </RouterLink>
    </section>
  </AuthLayout>

  <MainLayout
    v-else
    title="회원 탈퇴"
    active-nav="user"
    show-back
    back-to="/my"
    :show-bottom-nav="false"
  >
    <div class="mx-auto max-w-xl">
      <section v-if="step === 'guide'" aria-labelledby="withdraw-guide-title">
        <p class="text-caption font-bold tracking-widest text-danger">ACCOUNT WITHDRAWAL</p>
        <h2 id="withdraw-guide-title" class="mt-2.5 text-title font-bold leading-tight">
          트립스레드를 탈퇴하시겠어요?
        </h2>
        <p class="mt-2.5 text-body text-muted">
          탈퇴하기 전에 아래 변경 사항을 꼭 확인해 주세요. 탈퇴 후에는 계정을 복구할 수 없어요.
        </p>

        <div class="mt-6 rounded-card bg-canvas p-5 sm:p-6">
          <h3 class="text-base font-bold text-ink">탈퇴 시 변경되는 내용</h3>
          <ul class="mt-4 space-y-3.5">
            <li v-for="impact in withdrawImpacts" :key="impact.title" class="flex gap-3">
              <span aria-hidden="true" class="mt-2 size-1.5 shrink-0 rounded-full bg-danger"></span>
              <div class="min-w-0">
                <p class="text-sm font-bold text-ink">{{ impact.title }}</p>
                <p class="mt-0.5 text-sm leading-relaxed text-muted">{{ impact.description }}</p>
              </div>
            </li>
          </ul>
        </div>

        <label
          class="mt-5 flex cursor-pointer items-start gap-3 rounded-card border border-border bg-surface p-4"
        >
          <input
            v-model="agreed"
            type="checkbox"
            class="mt-0.5 size-5 shrink-0 accent-[var(--color-danger)]"
          />
          <span class="text-sm font-semibold text-ink">
            위 안내 사항을 모두 확인했으며, 탈퇴 시 계정 및 재사용 제한에 동의해요.
          </span>
        </label>

        <div class="mt-6 space-y-3">
          <button
            type="button"
            :disabled="!agreed"
            class="min-h-12 w-full rounded-control bg-danger px-5 text-body font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:bg-border disabled:text-muted"
            @click="goToConfirmStep"
          >
            본인 확인 후 탈퇴
          </button>
          <RouterLink
            to="/my"
            class="flex min-h-12 items-center justify-center rounded-control border border-border px-5 text-body font-semibold text-ink hover:bg-canvas"
          >
            취소
          </RouterLink>
        </div>
      </section>

      <section v-else aria-labelledby="withdraw-confirm-title">
        <p class="text-caption font-bold tracking-widest text-danger">IDENTITY VERIFICATION</p>
        <h2 id="withdraw-confirm-title" class="mt-2.5 text-title font-bold leading-tight">
          본인 확인
        </h2>
        <p class="mt-2.5 text-body text-muted">
          회원 탈퇴를 완료하려면 현재 계정 비밀번호를 다시 입력해 주세요.
        </p>

        <div
          v-if="auth.user?.email"
          class="mt-5 rounded-control bg-canvas px-4 py-3 text-sm text-muted"
        >
          탈퇴 계정: <strong class="font-bold text-ink">{{ auth.user.email }}</strong>
        </div>

        <form
          class="mt-6 space-y-4"
          novalidate
          :aria-busy="isSubmitting"
          @submit.prevent="submitWithdraw"
        >
          <div>
            <label for="withdraw-password" class="block text-[0.8125rem] font-bold text-muted">
              현재 비밀번호
            </label>
            <input
              id="withdraw-password"
              ref="passwordInput"
              v-model="currentPassword"
              type="password"
              name="currentPassword"
              autocomplete="current-password"
              placeholder="현재 비밀번호를 입력해 주세요"
              required
              :disabled="isSubmitting"
              :aria-invalid="Boolean(passwordError)"
              :aria-describedby="passwordError ? 'withdraw-password-error' : undefined"
              class="mt-1.5 h-[3.375rem] w-full rounded-control border border-border bg-canvas px-4 text-body placeholder:text-sm placeholder:text-muted aria-invalid:border-danger disabled:opacity-60"
              @input="clearPasswordError"
            />
            <p
              v-if="passwordError"
              id="withdraw-password-error"
              role="alert"
              class="mt-2 text-sm text-danger"
            >
              {{ passwordError }}
            </p>
          </div>

          <p
            v-if="submitError"
            role="alert"
            class="rounded-control border border-danger/20 bg-surface px-4 py-3 text-sm text-danger"
          >
            {{ submitError }}
          </p>

          <div class="flex gap-3 pt-2">
            <button
              type="button"
              :disabled="isSubmitting"
              class="min-h-12 flex-1 rounded-control border border-border px-4 text-body font-semibold text-ink hover:bg-canvas disabled:opacity-60"
              @click="backToGuideStep"
            >
              이전으로
            </button>
            <button
              type="submit"
              :disabled="isSubmitting"
              class="min-h-12 flex-1 rounded-control bg-danger px-4 text-body font-bold text-white hover:opacity-90 disabled:opacity-60"
            >
              {{ isSubmitting ? '탈퇴 처리 중…' : '회원 탈퇴' }}
            </button>
          </div>
        </form>
      </section>
    </div>
  </MainLayout>
</template>
