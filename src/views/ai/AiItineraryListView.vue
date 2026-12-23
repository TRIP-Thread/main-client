<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { fetchSavedAiItineraries } from '@/api/ai'
import AiItineraryComparison from '@/components/ai/AiItineraryComparison.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import MainLayout from '@/layouts/MainLayout.vue'
import {
  MAX_SAVED_AI_ITINERARIES,
  classifyAiError,
  formatAiDateTime,
  getPeriodMismatchInfo,
  isAbortError,
  isValidPositiveId,
} from '@/utils/ai'

const props = defineProps({
  tripId: {
    type: String,
    required: true,
  },
})

const items = ref([])
const comparing = ref(false)
const savedCount = ref(0)
const maxSaveLimit = ref(MAX_SAVED_AI_ITINERARIES)
const currentTripDays = ref(0)
const isLoading = ref(false)
const errorState = ref(null)

let controller = null

const hasValidTripId = computed(() => isValidPositiveId(props.tripId))
const backTo = computed(() =>
  hasValidTripId.value ? { name: 'trip-detail', params: { tripId: props.tripId } } : '/trips'
)
const isAtSaveLimit = computed(() => savedCount.value >= maxSaveLimit.value)

function getItemPeriodInfo(item) {
  return getPeriodMismatchInfo({
    totalDays: item.totalDays,
    currentTripDays: currentTripDays.value,
    periodMismatch: item.periodMismatch,
  })
}

async function loadSavedItineraries() {
  comparing.value = false
  controller?.abort()
  controller = null
  items.value = []
  savedCount.value = 0
  maxSaveLimit.value = MAX_SAVED_AI_ITINERARIES
  currentTripDays.value = 0
  errorState.value = null

  if (!hasValidTripId.value) {
    isLoading.value = false
    errorState.value = {
      kind: 'invalid-trip',
      title: '올바른 여행방 주소인지 확인해 주세요',
      message: '여행방 정보가 올바르지 않아 저장된 AI 일정을 불러올 수 없어요.',
      canRetry: false,
    }
    return
  }

  const request = new AbortController()
  controller = request
  isLoading.value = true

  try {
    const data = await fetchSavedAiItineraries(props.tripId, { signal: request.signal })
    if (request.signal.aborted) return
    items.value = Array.isArray(data?.items) ? data.items : []
    savedCount.value = Number.isInteger(data?.savedCount) ? data.savedCount : items.value.length
    maxSaveLimit.value = Number.isInteger(data?.maxSaveLimit)
      ? data.maxSaveLimit
      : MAX_SAVED_AI_ITINERARIES
    currentTripDays.value = Number.isInteger(data?.currentTripDays) ? data.currentTripDays : 0
  } catch (error) {
    if (request.signal.aborted || isAbortError(error)) return
    errorState.value = classifyAiError(
      error,
      '저장된 AI 일정을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      controller = null
    }
  }
}

watch(() => props.tripId, loadSavedItineraries, { immediate: true })
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <MainLayout
    title="저장된 AI 일정"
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
        <p class="text-body text-muted">저장된 AI 일정을 불러오는 중이에요.</p>
        <div aria-hidden="true" class="mt-6 space-y-3 motion-safe:animate-pulse">
          <div class="h-20 rounded-control bg-canvas"></div>
          <div class="h-20 rounded-control bg-canvas"></div>
        </div>
      </div>

      <section
        v-else-if="errorState"
        aria-labelledby="ai-list-error-title"
        class="rounded-card border border-border bg-surface p-6 text-center sm:p-8"
      >
        <span
          class="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-canvas text-danger"
        >
          <AppIcon name="bell" class="size-6" />
        </span>
        <h2 id="ai-list-error-title" class="mt-4 text-heading font-bold text-ink">
          {{ errorState.title }}
        </h2>
        <p role="alert" class="mt-2 text-body text-muted">{{ errorState.message }}</p>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <button
            v-if="errorState.canRetry"
            type="button"
            class="min-h-12 rounded-control bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
            @click="loadSavedItineraries"
          >
            다시 시도
          </button>
          <RouterLink
            to="/trips"
            class="inline-flex min-h-12 items-center rounded-control border border-border px-5 text-sm font-bold text-ink hover:bg-canvas"
          >
            내 여행으로 이동
          </RouterLink>
        </div>
      </section>

      <section v-else aria-labelledby="ai-saved-list-title">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p class="text-caption font-bold tracking-widest text-brand">AI ITINERARY</p>
            <h2 id="ai-saved-list-title" class="mt-1.5 text-title font-bold text-ink">
              저장된 추천 일정
            </h2>
            <p class="mt-2 text-body text-muted">
              <strong class="font-bold text-brand">
                {{ savedCount }} / {{ maxSaveLimit }}개 저장됨
              </strong>
              <span v-if="currentTripDays > 0"> · 현재 여행 기간 {{ currentTripDays }}일</span>
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <button
              v-if="items.length >= 2"
              type="button"
              class="min-h-12 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:text-brand-hover"
              @click="comparing = true"
            >
              일정 비교
            </button>
            <RouterLink
              :to="{ name: 'trip-ai-generate', params: { tripId } }"
              class="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-control bg-brand px-5 text-sm font-bold text-white hover:bg-brand-hover"
            >
              <AppIcon name="plus" class="size-5" />
              새 추천 생성
            </RouterLink>
          </div>
        </div>

        <p
          v-if="isAtSaveLimit"
          class="mt-4 rounded-control bg-brand-soft px-4 py-3 text-sm text-brand"
        >
          저장 한도({{ maxSaveLimit }}개)에 도달했어요. 새 추천 일정은 계속 만들 수 있고, 저장할 때
          기존 일정 1개를 삭제하고 교체할 수 있어요.
        </p>

        <AiItineraryComparison
          v-if="comparing"
          :trip-id="tripId"
          :items="items"
          @close="comparing = false"
          @refresh="loadSavedItineraries"
        />
        <ul v-if="items.length" class="mt-6 space-y-4">
          <li v-for="item in items" :key="item.aiItineraryId">
            <RouterLink
              :to="{
                name: 'trip-ai-detail',
                params: { tripId, aiItineraryId: String(item.aiItineraryId) },
              }"
              class="group block rounded-card border border-border bg-surface p-5 transition-colors hover:border-brand/50 hover:bg-brand-soft/20 sm:p-6"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <span
                      class="rounded-lg bg-brand-soft px-2.5 py-0.5 text-caption font-bold text-brand"
                    >
                      저장 원본 · 읽기 전용
                    </span>
                    <span
                      v-if="getItemPeriodInfo(item).isMismatch"
                      class="rounded-lg bg-canvas px-2.5 py-0.5 text-caption font-bold text-warning"
                    >
                      {{ getItemPeriodInfo(item).badgeLabel }}
                    </span>
                  </div>

                  <h3 class="mt-3 text-heading font-bold text-ink group-hover:text-brand">
                    {{ item.title }}
                  </h3>

                  <p
                    v-if="item.summaryReason"
                    class="mt-2 line-clamp-2 text-body leading-relaxed text-muted"
                  >
                    {{ item.summaryReason }}
                  </p>

                  <p
                    v-if="getItemPeriodInfo(item).isMismatch"
                    class="mt-2 text-caption font-semibold text-warning"
                  >
                    {{ getItemPeriodInfo(item).description }}
                  </p>

                  <dl
                    class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-muted"
                  >
                    <div class="inline-flex items-center gap-1">
                      <dt class="sr-only">일정 일수</dt>
                      <dd class="font-semibold text-ink">{{ item.totalDays }}일</dd>
                    </div>
                    <span aria-hidden="true">·</span>
                    <div class="inline-flex items-center gap-1">
                      <dt class="sr-only">장소 수</dt>
                      <dd class="font-semibold text-ink">{{ item.placeCount }}개 장소</dd>
                    </div>
                    <template v-if="item.savedByNickname">
                      <span aria-hidden="true">·</span>
                      <div class="inline-flex items-center gap-1">
                        <dt class="sr-only">저장자</dt>
                        <dd>{{ item.savedByNickname }}님 저장</dd>
                      </div>
                    </template>
                    <template v-if="item.savedAt || item.createdAt">
                      <span aria-hidden="true">·</span>
                      <div class="inline-flex items-center gap-1">
                        <dt class="sr-only">저장 시각</dt>
                        <dd>
                          <time :datetime="item.savedAt || item.createdAt">
                            {{ formatAiDateTime(item.savedAt || item.createdAt) }}
                          </time>
                        </dd>
                      </div>
                    </template>
                  </dl>
                </div>

                <AppIcon
                  name="chevron"
                  class="mt-1 size-5 shrink-0 text-muted group-hover:text-brand"
                />
              </div>
            </RouterLink>
          </li>
        </ul>

        <div
          v-else
          class="mt-8 flex min-h-[42dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
        >
          <span
            class="mb-4 inline-flex size-16 items-center justify-center rounded-2xl bg-brand-soft text-brand"
          >
            <AppIcon name="calendar" class="size-8" />
          </span>
          <h3 class="text-heading font-bold text-ink">아직 저장된 AI 일정이 없어요</h3>
          <p class="mt-2.5 max-w-md text-body leading-relaxed text-muted">
            공동 일정에 등록한 장소를 바탕으로 동선에 맞는 추천 일정을 만들어 보세요. 여행방당 최대
            {{ maxSaveLimit }}개까지 보관할 수 있어요.
          </p>
          <div class="mt-6 flex flex-wrap justify-center gap-3">
            <RouterLink
              :to="{ name: 'trip-ai-generate', params: { tripId } }"
              class="inline-flex min-h-12 items-center gap-1.5 rounded-control bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
            >
              <AppIcon name="plus" class="size-5" />
              새 추천 생성
            </RouterLink>
            <RouterLink
              :to="{ name: 'trip-detail', params: { tripId } }"
              class="inline-flex min-h-12 items-center rounded-control border border-border bg-surface px-5 text-sm font-bold text-ink hover:bg-brand-soft"
            >
              여행방으로 돌아가기
            </RouterLink>
          </div>
        </div>
      </section>
    </div>
  </MainLayout>
</template>
