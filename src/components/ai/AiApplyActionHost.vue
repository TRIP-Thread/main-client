<script setup>
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { fetchAiItineraryDetail } from '@/api/ai'
import { applyAiItinerary, fetchPlan } from '@/api/plan'
import { createAiApplyController } from '@/composables/aiApplyController'
import { formatTripDate } from '@/utils/trip'
import AiApplyChanges from './AiApplyChanges.vue'

const props = defineProps({
  tripId: { type: [String, Number], required: true },
  aiItineraryId: { type: [String, Number], required: true },
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['applied'])
const dialog = ref(null)
const content = ref(null)
const titleId = useId()
const controller = createAiApplyController({ fetchPlan, fetchAiItineraryDetail, applyAiItinerary })
const {
  preview,
  isLoading,
  isApplying,
  canApply,
  hasConflict,
  outcomeUnknown,
  loadError,
  applyError,
} = controller
const closeOnly = computed(() => outcomeUnknown.value || preview.value?.changes.length === 0)

watch([isLoading, applyError], ([loading, error]) => {
  if (loading || error) content.value?.scrollTo(0, 0)
})

function openConfirmation() {
  if (props.disabled || !dialog.value || dialog.value.open) return
  dialog.value.showModal()
  controller.open(props.tripId, props.aiItineraryId)
}

function closeConfirmation() {
  if (isApplying.value) return
  controller.close()
  dialog.value?.close()
}

async function confirm() {
  const applied = await controller.confirm()
  if (!applied) return

  closeConfirmation()
  emit('applied')
}

onBeforeUnmount(() => {
  controller.close()
  dialog.value?.close()
})
</script>

<template>
  <div class="w-full sm:w-auto">
    <button
      type="button"
      :disabled="disabled"
      class="flex min-h-12 w-full items-center justify-center rounded-control bg-brand px-5 text-body font-bold text-white hover:bg-brand-hover disabled:opacity-60 sm:w-auto"
      @click="openConfirmation"
    >
      공동 일정에 적용
    </button>

    <dialog
      ref="dialog"
      :aria-labelledby="titleId"
      class="m-auto w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-card bg-surface text-ink backdrop:bg-ink/45"
      @cancel.prevent="closeConfirmation"
      @click.self="closeConfirmation"
    >
      <form class="flex max-h-[85dvh] flex-col" @submit.prevent="confirm">
        <div
          ref="content"
          class="overflow-y-auto overscroll-contain p-5 focus-visible:-outline-offset-4 sm:p-6"
          tabindex="0"
        >
          <h2 :id="titleId" class="text-heading font-bold break-keep">AI 추천 적용 미리보기</h2>

          <p
            v-if="hasConflict"
            role="alert"
            class="mt-3 rounded-control bg-brand-soft p-3 text-sm break-keep text-brand-hover"
          >
            공동 일정이 변경됐어요.
            <span v-if="preview?.changes.length && !outcomeUnknown">
              최신 변경 내용을 확인한 뒤 다시 승인해 주세요.
            </span>
          </p>
          <p v-if="isLoading" role="status" class="mt-3 text-sm text-muted">
            공동 일정과 AI 추천안을 불러오는 중이에요.
          </p>
          <div v-else-if="loadError" class="mt-3">
            <p role="alert" class="text-sm text-danger">{{ loadError.message }}</p>
            <button
              v-if="loadError.canRetry"
              type="button"
              class="mt-2 min-h-11 rounded-control bg-brand-soft px-3 text-sm font-bold text-brand"
              @click="controller.reload()"
            >
              다시 불러오기
            </button>
          </div>

          <p v-if="applyError" role="alert" class="mt-3 text-sm text-danger">{{ applyError }}</p>
          <RouterLink
            v-if="outcomeUnknown"
            :to="{ name: 'trip-plan', params: { tripId } }"
            class="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline"
            @click="closeConfirmation"
          >
            공동 일정 확인하기
          </RouterLink>

          <div v-if="preview && !outcomeUnknown" class="mt-4 space-y-4">
            <dl class="space-y-2 rounded-control bg-canvas p-3 text-sm">
              <div class="flex flex-wrap items-baseline gap-x-2">
                <dt class="font-semibold">현재 여행</dt>
                <dd class="text-muted">
                  {{ formatTripDate(preview.plan.startDate) }} –
                  {{ formatTripDate(preview.plan.endDate) }} · {{ preview.plan.totalDays }}일
                </dd>
              </div>
              <div class="flex flex-wrap items-baseline gap-x-2">
                <dt class="font-semibold">선택한 추천안</dt>
                <dd class="min-w-0 text-muted [overflow-wrap:anywhere]">
                  {{ preview.recommendation.title || 'AI 추천 일정' }} ·
                  {{ preview.recommendation.totalDays }}일
                </dd>
              </div>
            </dl>
            <p v-if="preview.period.applyNotice" class="text-sm break-keep text-warning">
              {{ preview.period.applyNotice }}
            </p>
            <AiApplyChanges :preview="preview" />
          </div>
        </div>

        <div class="flex shrink-0 gap-3 border-t border-border p-4 sm:px-6">
          <button
            type="button"
            autofocus
            :disabled="isApplying"
            class="min-h-12 flex-1 rounded-control bg-canvas px-3 text-sm font-bold disabled:opacity-60"
            @click="closeConfirmation"
          >
            {{ closeOnly ? '닫기' : '취소' }}
          </button>
          <button
            v-if="!closeOnly"
            type="submit"
            :disabled="!canApply"
            class="min-h-12 flex-1 rounded-control bg-brand px-3 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-60"
          >
            {{ isApplying ? '적용 중…' : hasConflict ? '다시 승인하기' : '적용하기' }}
          </button>
        </div>
      </form>
    </dialog>
  </div>
</template>
