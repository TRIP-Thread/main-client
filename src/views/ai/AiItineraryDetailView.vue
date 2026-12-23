<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { deleteAiItinerary, fetchAiItineraryDetail, regenerateAiItinerary } from '@/api/ai'
import AiApplyActionHost from '@/components/ai/AiApplyActionHost.vue'
import AiDayList from '@/components/ai/AiDayList.vue'
import AiGenerationSkeleton from '@/components/ai/AiGenerationSkeleton.vue'
import AiItineraryComparison from '@/components/ai/AiItineraryComparison.vue'
import AiSaveModal from '@/components/ai/AiSaveModal.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import DayRouteMap from '@/components/common/DayRouteMap.vue'
import MainLayout from '@/layouts/MainLayout.vue'
import {
  MAX_AI_PROMPT_LENGTH,
  classifyAiError,
  formatAiDateTime,
  getOmittedPlacesInfo,
  getPeriodMismatchInfo,
  getPlaceCategoryLabel,
  getTextCodePointLength,
  isAbortError,
  isValidPositiveId,
  normalizeItineraryDays,
  validateAiPrompt,
} from '@/utils/ai'
import { getFieldErrors } from '@/utils/error'

const props = defineProps({
  tripId: {
    type: String,
    required: true,
  },
  aiItineraryId: {
    type: String,
    required: true,
  },
})

const router = useRouter()

const itinerary = ref(null)
const comparing = ref(false)
const isLoading = ref(false)
const loadError = ref(null)

const isSaveModalOpen = ref(false)
const isDeleteModalOpen = ref(false)
const isDeleting = ref(false)
const deleteError = ref('')
const statusFeedback = ref('')

const regeneratePrompt = ref('')
const regenerateInputEl = ref(null)
const regenerateValidationError = ref('')
const regenerateError = ref(null)
const isRegenerating = ref(false)

let detailController = null
let regenerateController = null
let isActive = true
let deleteController = null

const hasValidTripId = computed(() => isValidPositiveId(props.tripId))
const hasValidItineraryId = computed(() => isValidPositiveId(props.aiItineraryId))
const backTo = computed(() =>
  hasValidTripId.value ? { name: 'trip-ai-list', params: { tripId: props.tripId } } : '/trips'
)
const isSaved = computed(() => itinerary.value?.status === 'SAVED')
const headerTitle = computed(() => (isSaved.value ? '저장된 AI 일정' : 'AI 추천 일정'))
const statusBadgeLabel = computed(() =>
  isSaved.value ? '저장 원본 · 읽기 전용' : 'AI 추천 · 읽기 전용'
)

const periodMismatchInfo = computed(() =>
  getPeriodMismatchInfo({
    totalDays: itinerary.value?.totalDays,
    currentTripDays: itinerary.value?.currentTripDays,
    periodMismatch: itinerary.value?.periodMismatch,
  })
)

const omittedInfo = computed(() => getOmittedPlacesInfo(itinerary.value?.omittedPlaces))

const normalizedDays = computed(() =>
  normalizeItineraryDays(itinerary.value?.days, itinerary.value?.totalDays)
)

const regeneratePromptLength = computed(() => getTextCodePointLength(regeneratePrompt.value))

async function loadItinerary() {
  deleteController?.abort()
  deleteController = null
  detailController?.abort()
  detailController = null
  regenerateController?.abort()
  regenerateController = null

  itinerary.value = null
  comparing.value = false
  loadError.value = null
  isSaveModalOpen.value = false
  isDeleteModalOpen.value = false
  isDeleting.value = false
  deleteError.value = ''
  statusFeedback.value = ''
  regeneratePrompt.value = ''
  regenerateValidationError.value = ''
  regenerateError.value = null
  isRegenerating.value = false

  if (!hasValidTripId.value || !hasValidItineraryId.value) {
    isLoading.value = false
    loadError.value = {
      kind: 'invalid-id',
      title: '올바른 AI 일정 주소인지 확인해 주세요',
      message: '여행방 또는 AI 추천 일정 정보를 확인할 수 없어요.',
      canRetry: false,
    }
    return
  }

  const request = new AbortController()
  detailController = request
  isLoading.value = true

  try {
    const detail = await fetchAiItineraryDetail(props.tripId, props.aiItineraryId, {
      signal: request.signal,
    })
    if (request.signal.aborted || !isActive) return
    itinerary.value = detail
  } catch (error) {
    if (request.signal.aborted || isAbortError(error) || !isActive) return
    loadError.value = classifyAiError(
      error,
      'AI 추천 일정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted && isActive) {
      isLoading.value = false
      detailController = null
    }
  }
}

watch([() => props.tripId, () => props.aiItineraryId], loadItinerary, { immediate: true })

onBeforeUnmount(() => {
  isActive = false
  deleteController?.abort()
  detailController?.abort()
  regenerateController?.abort()
})

function handleSaved(savedItinerary) {
  isSaveModalOpen.value = false
  itinerary.value = savedItinerary
  deleteError.value = ''
  statusFeedback.value =
    '추천 일정을 저장했어요. 저장된 AI 일정 목록에서 언제든 다시 확인할 수 있어요.'
}

function handleApplied() {
  statusFeedback.value = 'AI 추천안을 공동 일정에 적용했어요.'
  return router.push({ name: 'trip-plan', params: { tripId: props.tripId } })
}

function openDeleteModal() {
  if (isRegenerating.value || isDeleting.value) return
  deleteError.value = ''
  isDeleteModalOpen.value = true
}

function handleDeleteModalOpen(nextOpen) {
  if (!nextOpen && isDeleting.value) return
  isDeleteModalOpen.value = nextOpen
}

async function confirmDelete() {
  if (!itinerary.value || isDeleting.value) return
  const request = new AbortController()
  const tripId = props.tripId
  deleteController = request
  isDeleting.value = true
  deleteError.value = ''

  try {
    await deleteAiItinerary(tripId, itinerary.value.aiItineraryId, { signal: request.signal })
    if (request.signal.aborted) return
    isDeleteModalOpen.value = false
    await router.replace({
      name: 'trip-ai-list',
      params: { tripId },
    })
  } catch (error) {
    if (request.signal.aborted) return
    isDeleteModalOpen.value = false
    const classified = classifyAiError(
      error,
      '저장된 AI 일정을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
    deleteError.value = classified.message
  } finally {
    if (!request.signal.aborted) {
      isDeleting.value = false
      deleteController = null
    }
  }
}

function handleRegenerateInput() {
  regenerateValidationError.value = ''
  if (regenerateError.value?.kind === 'invalid-input') {
    regenerateError.value = null
  }
}

async function submitRegenerate() {
  if (!itinerary.value || isRegenerating.value || isDeleting.value) return

  regenerateValidationError.value = validateAiPrompt(regeneratePrompt.value, { required: true })
  regenerateError.value = null
  if (regenerateValidationError.value) {
    await nextTick()
    regenerateInputEl.value?.focus()
    return
  }

  regenerateController?.abort()
  const request = new AbortController()
  regenerateController = request
  isRegenerating.value = true

  try {
    const nextItinerary = await regenerateAiItinerary(
      props.tripId,
      itinerary.value.aiItineraryId,
      { userPrompt: regeneratePrompt.value },
      { signal: request.signal }
    )
    if (request.signal.aborted || !isActive) return
    await router.push({
      name: 'trip-ai-detail',
      params: {
        tripId: props.tripId,
        aiItineraryId: String(nextItinerary.aiItineraryId),
      },
    })
  } catch (error) {
    if (request.signal.aborted || isAbortError(error) || !isActive) return
    const classified = classifyAiError(
      error,
      '추가 요청으로 일정을 다시 생성하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
    const fieldErrors = getFieldErrors(error)
    if (fieldErrors.userPrompt) {
      regenerateValidationError.value = fieldErrors.userPrompt
      await nextTick()
      regenerateInputEl.value?.focus()
    }
    regenerateError.value = classified
  } finally {
    if (!request.signal.aborted && isActive) {
      isRegenerating.value = false
      regenerateController = null
    }
  }
}
</script>

<template>
  <MainLayout
    :title="headerTitle"
    active-nav="trip"
    show-back
    :back-to="backTo"
    :show-bottom-nav="false"
  >
    <div class="mx-auto max-w-3xl">
      <div
        v-if="isLoading"
        role="status"
        class="rounded-card border border-border bg-surface p-6 text-center"
      >
        <p class="text-body text-muted">AI 추천 일정을 불러오는 중이에요.</p>
        <div aria-hidden="true" class="mt-6 space-y-3 motion-safe:animate-pulse">
          <div class="h-28 rounded-control bg-canvas"></div>
          <div class="h-24 rounded-control bg-canvas"></div>
          <div class="h-24 rounded-control bg-canvas"></div>
        </div>
      </div>

      <section
        v-else-if="loadError"
        aria-labelledby="ai-detail-error-title"
        class="rounded-card border border-border bg-surface p-6 text-center sm:p-8"
      >
        <span
          class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-canvas text-danger"
        >
          <AppIcon name="bell" class="size-6" />
        </span>
        <h2 id="ai-detail-error-title" class="mt-4 text-heading font-bold text-ink">
          {{ loadError.title }}
        </h2>
        <p role="alert" class="mt-2 text-body text-muted">{{ loadError.message }}</p>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <button
            v-if="loadError.canRetry"
            type="button"
            class="min-h-12 rounded-control bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
            @click="loadItinerary"
          >
            다시 시도
          </button>
          <RouterLink
            v-if="hasValidTripId && loadError.kind === 'itinerary-not-found'"
            :to="{ name: 'trip-ai-list', params: { tripId } }"
            class="inline-flex min-h-12 items-center rounded-control bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
          >
            저장된 AI 일정 목록
          </RouterLink>
          <RouterLink
            to="/trips"
            class="inline-flex min-h-12 items-center rounded-control border border-border px-5 text-sm font-bold text-ink hover:bg-canvas"
          >
            내 여행으로 이동
          </RouterLink>
        </div>
      </section>

      <div v-else-if="itinerary" class="space-y-6">
        <p
          v-if="statusFeedback"
          role="status"
          class="rounded-control bg-brand-soft px-4 py-3 text-sm font-semibold text-success"
        >
          {{ statusFeedback }}
        </p>

        <p
          v-if="deleteError"
          role="alert"
          class="rounded-control border border-danger/20 bg-surface px-4 py-3 text-sm text-danger"
        >
          {{ deleteError }}
        </p>

        <section aria-labelledby="ai-detail-title" class="rounded-card bg-brand-soft p-5 sm:p-7">
          <div class="flex flex-wrap items-center gap-2">
            <span class="rounded-lg bg-surface px-2.5 py-1 text-caption font-bold text-brand">
              {{ statusBadgeLabel }}
            </span>
            <span
              v-if="periodMismatchInfo.isMismatch"
              class="rounded-lg bg-surface px-2.5 py-1 text-caption font-bold text-warning"
            >
              {{ periodMismatchInfo.badgeLabel }}
            </span>
          </div>

          <h2 id="ai-detail-title" class="mt-3 text-title font-bold text-ink">
            {{ itinerary.title }}
          </h2>

          <p class="mt-2 text-sm text-muted">
            <strong class="font-semibold text-ink">{{ itinerary.totalDays }}일</strong>
            <span> · </span>
            <strong class="font-semibold text-ink">{{ itinerary.placeCount }}개 장소</strong>
            <template v-if="isSaved && itinerary.savedAt">
              <span> · </span>
              <time :datetime="itinerary.savedAt">
                {{ formatAiDateTime(itinerary.savedAt) }} 저장
              </time>
            </template>
            <template v-else-if="itinerary.createdAt">
              <span> · </span>
              <time :datetime="itinerary.createdAt">
                {{ formatAiDateTime(itinerary.createdAt) }} 생성
              </time>
            </template>
          </p>

          <div
            v-if="itinerary.summaryReason"
            class="mt-4 rounded-control bg-surface/90 p-4 text-body leading-relaxed text-ink"
          >
            <p class="text-caption font-bold text-brand">추천 구성 이유</p>
            <p class="mt-1">{{ itinerary.summaryReason }}</p>
          </div>

          <p
            v-if="itinerary.userPrompt"
            class="mt-3 rounded-control bg-surface/65 px-3.5 py-2.5 text-sm text-muted"
          >
            <span class="font-semibold text-ink">적용된 요청:</span>
            {{ itinerary.userPrompt }}
          </p>

          <div
            v-if="periodMismatchInfo.isMismatch"
            class="mt-4 rounded-control border border-warning/25 bg-surface px-4 py-3 text-sm text-warning"
          >
            {{ periodMismatchInfo.description }}
          </div>

          <p class="mt-4 text-caption text-muted">
            이 일정은 읽기 전용이에요. 순서를 조정하려면 아래 추가 요청으로 다시 생성하거나, 공동
            일정에 적용한 뒤 직접 수정할 수 있어요.
          </p>
          <button
            type="button"
            class="mt-3 min-h-11 rounded-control bg-surface px-4 text-sm font-bold text-brand hover:text-brand-hover disabled:opacity-60"
            :disabled="isRegenerating || isDeleting"
            @click="comparing = true"
          >
            공동 일정과 비교
          </button>
          <AiItineraryComparison
            v-if="comparing"
            :trip-id="tripId"
            :ai-itinerary-id="itinerary.aiItineraryId"
            @close="comparing = false"
          />
        </section>

        <section
          v-if="omittedInfo.hasOmitted"
          aria-labelledby="ai-omitted-title"
          class="rounded-card border border-warning/30 bg-surface p-5"
        >
          <div class="flex items-start gap-3">
            <span
              class="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-canvas text-warning"
            >
              <AppIcon name="pin" class="size-5" />
            </span>
            <div class="min-w-0 flex-1">
              <h3 id="ai-omitted-title" class="text-body font-bold text-ink">
                일부 등록 장소가 추천에서 제외됐어요 ({{ omittedInfo.count }}곳)
              </h3>
              <p class="mt-1 text-sm text-muted">{{ omittedInfo.noticeText }}</p>
              <ul class="mt-3 flex flex-wrap gap-2">
                <li v-for="place in omittedInfo.items" :key="place.placeId ?? place.name">
                  <RouterLink
                    v-if="isValidPositiveId(place.placeId)"
                    :to="`/places/${encodeURIComponent(place.placeId)}`"
                    class="inline-flex items-center gap-1.5 rounded-lg bg-canvas px-3 py-1.5 text-caption font-semibold text-ink hover:bg-brand-soft hover:text-brand"
                  >
                    <span>{{ place.name }}</span>
                    <span class="text-muted">{{ getPlaceCategoryLabel(place.category) }}</span>
                  </RouterLink>
                  <span
                    v-else
                    class="inline-flex items-center gap-1.5 rounded-lg bg-canvas px-3 py-1.5 text-caption font-semibold text-ink"
                  >
                    <span>{{ place.name }}</span>
                    <span class="text-muted">{{ getPlaceCategoryLabel(place.category) }}</span>
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        <DayRouteMap :key="itinerary.aiItineraryId" :days="normalizedDays" />
        <AiDayList :days="normalizedDays" :current-trip-days="itinerary.currentTripDays || 0" />

        <section
          aria-label="일정 작업"
          class="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface p-4 sm:p-5"
        >
          <AiApplyActionHost
            :trip-id="tripId"
            :ai-itinerary-id="itinerary.aiItineraryId"
            :disabled="isRegenerating || isDeleting"
            @applied="handleApplied"
          />

          <button
            v-if="!isSaved"
            type="button"
            :disabled="isRegenerating"
            class="min-h-12 flex-1 rounded-control bg-brand-soft px-5 text-body font-bold text-brand hover:bg-brand hover:text-white disabled:opacity-60 sm:flex-none"
            @click="isSaveModalOpen = true"
          >
            저장하기
          </button>

          <button
            v-else
            type="button"
            :disabled="isRegenerating || isDeleting"
            class="min-h-12 flex-1 rounded-control border border-danger/30 px-5 text-body font-bold text-danger hover:bg-danger/5 disabled:opacity-60 sm:flex-none"
            @click="openDeleteModal"
          >
            저장 일정 삭제
          </button>

          <RouterLink
            :to="{ name: 'trip-ai-list', params: { tripId } }"
            class="inline-flex min-h-12 items-center justify-center rounded-control border border-border px-4 text-sm font-semibold text-muted hover:bg-canvas hover:text-ink sm:ml-auto"
          >
            저장 목록
          </RouterLink>
        </section>

        <section
          aria-labelledby="ai-regenerate-title"
          class="rounded-card border border-border bg-surface p-5 sm:p-6"
        >
          <h3 id="ai-regenerate-title" class="text-heading font-bold text-ink">
            추가 요청으로 다시 추천받기
          </h3>
          <p class="mt-2 text-sm leading-relaxed text-muted">
            {{
              isSaved
                ? '현재 저장 원본은 수정하지 않고, 입력한 요청을 반영한 새로운 추천 일정(초안)을 만들어요.'
                : '현재 추천 결과를 바탕으로 입력한 요청을 반영한 새로운 추천 일정을 만들어요.'
            }}
          </p>

          <AiGenerationSkeleton
            v-if="isRegenerating"
            heading="추가 요청으로 새 일정을 만들고 있어요"
            description="기존 일정과 추가 요청을 바탕으로 새로운 동선을 구성하고 있어요. 최대 30초 정도 걸릴 수 있어요."
            class="mt-5"
          />

          <div
            v-if="!isRegenerating && regenerateError"
            role="alert"
            class="mt-5 rounded-control border border-danger/25 bg-canvas p-4"
          >
            <p class="text-sm font-bold text-danger">{{ regenerateError.title }}</p>
            <p class="mt-1 text-sm text-ink">{{ regenerateError.message }}</p>
            <p
              v-if="regenerateError.keepPlanNotice"
              class="mt-1.5 text-caption font-semibold text-brand"
            >
              기존 원본과 공동 일정은 변경되지 않았어요.
            </p>
            <div class="mt-3 flex flex-wrap gap-2">
              <template v-if="regenerateError.kind === 'no-places'">
                <RouterLink
                  to="/places"
                  class="inline-flex min-h-10 items-center rounded-control bg-brand px-3.5 text-xs font-bold text-white hover:bg-brand-hover"
                >
                  장소 탐색
                </RouterLink>
                <RouterLink
                  :to="{ name: 'trip-detail', params: { tripId } }"
                  class="inline-flex min-h-10 items-center rounded-control border border-border bg-surface px-3.5 text-xs font-bold text-ink hover:bg-canvas"
                >
                  여행방으로 이동
                </RouterLink>
              </template>
              <button
                v-else-if="regenerateError.canRetry"
                type="button"
                class="min-h-10 rounded-control bg-brand px-3.5 text-xs font-bold text-white hover:bg-brand-hover"
                @click="submitRegenerate"
              >
                다시 생성
              </button>
              <RouterLink
                v-else-if="regenerateError.kind === 'itinerary-not-found'"
                :to="{ name: 'trip-ai-list', params: { tripId } }"
                class="inline-flex min-h-10 items-center rounded-control bg-brand px-3.5 text-xs font-bold text-white hover:bg-brand-hover"
              >
                저장 목록으로 이동
              </RouterLink>
            </div>
          </div>

          <form
            class="mt-5"
            novalidate
            :aria-busy="isRegenerating"
            @submit.prevent="submitRegenerate"
          >
            <fieldset :disabled="isRegenerating || isDeleting">
              <legend class="sr-only">추가 요청 입력</legend>
              <label for="ai-regenerate-prompt" class="mb-2 block text-sm font-semibold text-ink">
                추가 요청 <span class="text-danger" aria-hidden="true">*</span>
                <span class="sr-only">(필수)</span>
              </label>
              <textarea
                id="ai-regenerate-prompt"
                ref="regenerateInputEl"
                v-model="regeneratePrompt"
                name="userPrompt"
                rows="3"
                required
                placeholder="예: DAY 1의 카페를 해변보다 먼저 방문하게 순서를 바꾸고, DAY 2에 성산일출봉도 넣어줘"
                :aria-invalid="
                  Boolean(regenerateValidationError) ||
                  regeneratePromptLength > MAX_AI_PROMPT_LENGTH
                "
                :aria-describedby="
                  regenerateValidationError
                    ? 'ai-regenerate-hint ai-regenerate-error'
                    : 'ai-regenerate-hint'
                "
                class="ai-regenerate-input"
                @input="handleRegenerateInput"
              />
              <div
                id="ai-regenerate-hint"
                class="mt-2 flex items-center justify-between gap-2 text-caption text-muted"
              >
                <span>방문 순서 조정이나 날짜 변경 요청을 구체적으로 입력해 주세요.</span>
                <span
                  class="shrink-0"
                  :class="{
                    'font-semibold text-danger': regeneratePromptLength > MAX_AI_PROMPT_LENGTH,
                  }"
                >
                  {{ regeneratePromptLength }} / {{ MAX_AI_PROMPT_LENGTH }}자
                </span>
              </div>
              <p
                v-if="regenerateValidationError"
                id="ai-regenerate-error"
                role="alert"
                class="mt-2 text-sm text-danger"
              >
                {{ regenerateValidationError }}
              </p>
            </fieldset>

            <button
              type="submit"
              :disabled="isRegenerating || isDeleting"
              class="mt-4 flex min-h-12 w-full items-center justify-center rounded-control bg-brand-soft px-5 text-body font-bold text-brand hover:bg-brand hover:text-white disabled:cursor-wait disabled:opacity-60"
            >
              {{ isRegenerating ? '새 추천 일정 생성 중…' : '추가 요청으로 재생성' }}
            </button>
          </form>
        </section>

        <AiSaveModal
          v-if="!isSaved"
          v-model:open="isSaveModalOpen"
          :trip-id="tripId"
          :ai-itinerary-id="itinerary.aiItineraryId"
          :default-title="itinerary.title || ''"
          @saved="handleSaved"
        />

        <ConfirmModal
          v-if="isSaved"
          :open="isDeleteModalOpen"
          title="저장한 추천 일정을 삭제할까요?"
          description="저장 원본을 삭제해도 이미 적용된 공동 일정에는 영향이 없어요."
          :confirm-label="isDeleting ? '삭제 중…' : '삭제'"
          tone="danger"
          @update:open="handleDeleteModalOpen"
          @confirm="confirmDelete"
        />
      </div>
    </div>
  </MainLayout>
</template>

<style scoped>
.ai-regenerate-input {
  display: block;
  width: 100%;
  min-width: 0;
  min-height: 6.5rem;
  resize: vertical;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  background: var(--color-canvas);
  padding: 0.875rem 1rem;
  font: inherit;
}

.ai-regenerate-input[aria-invalid='true'] {
  border-color: var(--color-danger);
}

.ai-regenerate-input:disabled {
  opacity: 0.65;
}
</style>
