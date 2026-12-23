<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { generateAiItinerary } from '@/api/ai'
import AiGenerationSkeleton from '@/components/ai/AiGenerationSkeleton.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import MainLayout from '@/layouts/MainLayout.vue'
import {
  MAX_AI_PROMPT_LENGTH,
  classifyAiError,
  getTextCodePointLength,
  isAbortError,
  isValidPositiveId,
  validateAiPrompt,
} from '@/utils/ai'
import { getFieldErrors } from '@/utils/error'

const props = defineProps({
  tripId: {
    type: String,
    required: true,
  },
})

const router = useRouter()

const userPrompt = ref('')
const promptInputEl = ref(null)
const validationError = ref('')
const isGenerating = ref(false)
const errorState = ref(null)

let controller = null
let isActive = true

const hasValidTripId = computed(() => isValidPositiveId(props.tripId))
const backTo = computed(() =>
  hasValidTripId.value ? { name: 'trip-ai-list', params: { tripId: props.tripId } } : '/trips'
)
const promptLength = computed(() => getTextCodePointLength(userPrompt.value))

function resetState() {
  controller?.abort()
  controller = null
  isGenerating.value = false
  validationError.value = ''
  errorState.value = null
}

watch(() => props.tripId, resetState)

onBeforeUnmount(() => {
  isActive = false
  controller?.abort()
})

function handlePromptInput() {
  validationError.value = ''
  if (errorState.value?.kind === 'invalid-input') {
    errorState.value = null
  }
}

async function submitGenerate() {
  if (isGenerating.value || !hasValidTripId.value) return

  validationError.value = validateAiPrompt(userPrompt.value, { required: false })
  errorState.value = null
  if (validationError.value) {
    await nextTick()
    promptInputEl.value?.focus()
    return
  }

  controller?.abort()
  const request = new AbortController()
  controller = request
  isGenerating.value = true

  try {
    const created = await generateAiItinerary(
      props.tripId,
      { userPrompt: userPrompt.value },
      { signal: request.signal }
    )
    if (request.signal.aborted || !isActive) return
    await router.replace({
      name: 'trip-ai-detail',
      params: {
        tripId: props.tripId,
        aiItineraryId: String(created.aiItineraryId),
      },
    })
  } catch (error) {
    if (request.signal.aborted || isAbortError(error) || !isActive) return
    const classified = classifyAiError(
      error,
      'AI 추천 일정을 만들지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
    const fieldErrors = getFieldErrors(error)
    if (fieldErrors.userPrompt) {
      validationError.value = fieldErrors.userPrompt
      await nextTick()
      promptInputEl.value?.focus()
    }
    errorState.value = classified
  } finally {
    if (!request.signal.aborted && isActive) {
      isGenerating.value = false
      controller = null
    }
  }
}
</script>

<template>
  <MainLayout
    title="AI 추천 일정 생성"
    active-nav="trip"
    show-back
    :back-to="backTo"
    :show-bottom-nav="false"
  >
    <div class="mx-auto max-w-xl">
      <section
        v-if="!hasValidTripId"
        aria-labelledby="ai-generate-invalid-title"
        class="rounded-card border border-border bg-surface p-6 text-center"
      >
        <h2 id="ai-generate-invalid-title" class="text-heading font-bold text-ink">
          올바른 여행방 주소인지 확인해 주세요
        </h2>
        <p role="alert" class="mt-2 text-body text-muted">
          여행방 정보를 확인할 수 없어 AI 추천 일정을 생성할 수 없어요.
        </p>
        <RouterLink
          to="/trips"
          class="mt-5 inline-flex min-h-12 items-center rounded-control bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
        >
          내 여행으로 이동
        </RouterLink>
      </section>

      <section v-else aria-labelledby="ai-generate-title">
        <p class="text-caption font-bold tracking-widest text-brand">AI RECOMMENDATION</p>
        <h2 id="ai-generate-title" class="mt-2 text-title font-bold text-ink">
          등록된 장소로 추천 일정을 만들어요
        </h2>
        <p class="mt-3 text-body leading-relaxed text-muted">
          이 여행방의 후보지와 DAY에 등록된 장소, 여행 기간만 참고해 추천 동선을 구성해요. 일반 채팅
          내용은 사용하지 않으며, 생성해도 기존 공동 일정은 변경되지 않아요.
        </p>

        <AiGenerationSkeleton v-if="isGenerating" class="mt-6" />

        <div
          v-if="!isGenerating && errorState"
          role="alert"
          class="mt-6 rounded-card border border-border bg-surface p-5 sm:p-6"
        >
          <div class="flex items-start gap-3">
            <span
              class="inline-flex size-10 shrink-0 items-center justify-center rounded-xl"
              :class="
                errorState.kind === 'no-places'
                  ? 'bg-brand-soft text-brand'
                  : 'bg-canvas text-danger'
              "
            >
              <AppIcon :name="errorState.kind === 'no-places' ? 'pin' : 'bell'" class="size-5" />
            </span>
            <div class="min-w-0 flex-1">
              <h3 class="text-heading font-bold text-ink">{{ errorState.title }}</h3>
              <p class="mt-1.5 text-body leading-relaxed text-muted">{{ errorState.message }}</p>
              <p
                v-if="errorState.keepPlanNotice"
                class="mt-2 text-caption font-semibold text-brand"
              >
                기존 공동 일정은 변경되지 않았어요.
              </p>
            </div>
          </div>

          <div class="mt-5 flex flex-wrap gap-2.5">
            <template v-if="errorState.kind === 'no-places'">
              <RouterLink
                to="/places"
                class="inline-flex min-h-11 items-center rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover"
              >
                장소 탐색
              </RouterLink>
              <RouterLink
                :to="{ name: 'trip-detail', params: { tripId } }"
                class="inline-flex min-h-11 items-center rounded-control border border-border bg-surface px-4 text-sm font-bold text-ink hover:bg-canvas"
              >
                여행방으로 이동
              </RouterLink>
            </template>

            <template
              v-else-if="errorState.kind === 'forbidden' || errorState.kind === 'trip-not-found'"
            >
              <RouterLink
                to="/trips"
                class="inline-flex min-h-11 items-center rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover"
              >
                내 여행으로 이동
              </RouterLink>
            </template>

            <template v-else-if="errorState.canRetry">
              <button
                type="button"
                class="min-h-11 rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover"
                @click="submitGenerate"
              >
                다시 생성
              </button>
              <RouterLink
                :to="{ name: 'trip-detail', params: { tripId } }"
                class="inline-flex min-h-11 items-center rounded-control border border-border bg-surface px-4 text-sm font-bold text-ink hover:bg-canvas"
              >
                여행방으로 이동
              </RouterLink>
            </template>
          </div>
        </div>

        <form class="mt-6" novalidate :aria-busy="isGenerating" @submit.prevent="submitGenerate">
          <fieldset :disabled="isGenerating" class="space-y-4">
            <legend class="sr-only">AI 추천 일정 생성 옵션</legend>
            <div>
              <label for="ai-generate-prompt" class="mb-2 block text-sm font-semibold text-ink">
                추가 요청 <span class="font-normal text-muted">(선택)</span>
              </label>
              <textarea
                id="ai-generate-prompt"
                ref="promptInputEl"
                v-model="userPrompt"
                name="userPrompt"
                rows="4"
                placeholder="예: 동선이 무리 없게 서부 위주로 여유 있게 짜줘"
                :aria-invalid="Boolean(validationError) || promptLength > MAX_AI_PROMPT_LENGTH"
                :aria-describedby="
                  validationError
                    ? 'ai-generate-prompt-hint ai-generate-prompt-error'
                    : 'ai-generate-prompt-hint'
                "
                class="ai-prompt-input"
                @input="handlePromptInput"
              />
              <div
                id="ai-generate-prompt-hint"
                class="mt-2 flex items-center justify-between gap-3 text-caption text-muted"
              >
                <span>원하는 분위기나 동선 조건이 있다면 자유롭게 적어 주세요.</span>
                <span
                  class="shrink-0"
                  :class="{ 'font-semibold text-danger': promptLength > MAX_AI_PROMPT_LENGTH }"
                >
                  {{ promptLength }} / {{ MAX_AI_PROMPT_LENGTH }}자
                </span>
              </div>
              <p
                v-if="validationError"
                id="ai-generate-prompt-error"
                role="alert"
                class="mt-2 text-sm text-danger"
              >
                {{ validationError }}
              </p>
            </div>
          </fieldset>

          <div class="mt-6 space-y-3">
            <button
              type="submit"
              :disabled="isGenerating"
              class="flex min-h-12 w-full items-center justify-center rounded-control bg-brand px-6 py-3 text-body font-bold text-white hover:bg-brand-hover disabled:cursor-wait disabled:opacity-60"
            >
              {{ isGenerating ? 'AI 추천 생성 중…' : 'AI 추천 일정 생성' }}
            </button>
            <RouterLink
              v-if="!isGenerating"
              :to="{ name: 'trip-ai-list', params: { tripId } }"
              class="flex min-h-12 items-center justify-center rounded-control border border-border px-6 py-3 text-sm font-semibold text-ink hover:bg-canvas"
            >
              저장된 AI 일정 보기
            </RouterLink>
          </div>
        </form>
      </section>
    </div>
  </MainLayout>
</template>

<style scoped>
.ai-prompt-input {
  display: block;
  width: 100%;
  min-width: 0;
  min-height: 7.5rem;
  resize: vertical;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-canvas);
  padding: 0.875rem 1rem;
  font: inherit;
}

.ai-prompt-input[aria-invalid='true'] {
  border-color: var(--color-danger);
}

.ai-prompt-input:disabled {
  opacity: 0.65;
}
</style>
