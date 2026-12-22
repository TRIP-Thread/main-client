<script setup>
import { computed, nextTick, ref, useId } from 'vue'
import { getPeriodMismatchInfo } from '@/utils/ai'

/**
 * UI-19 공동 일정 적용 확인 모달 어댑터 경계.
 * plan 도메인의 apply-ai 확인 모달(POST /api/v1/trips/{tripId}/plan/apply-ai) 머지 후
 * 이 호스트 내부 구현을 교체해 바로 연동할 수 있도록 계약 props를 고정한다.
 */
const props = defineProps({
  tripId: {
    type: [String, Number],
    required: true,
  },
  aiItineraryId: {
    type: [String, Number],
    required: true,
  },
  totalDays: {
    type: Number,
    default: 0,
  },
  currentTripDays: {
    type: Number,
    default: 0,
  },
  periodMismatch: {
    type: Boolean,
    default: false,
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  label: {
    type: String,
    default: '공동 일정에 적용',
  },
})

defineEmits(['applied'])

const dialog = ref(null)
const closeButton = ref(null)
const titleId = useId()
const descId = useId()

const periodMismatchInfo = computed(() =>
  getPeriodMismatchInfo({
    totalDays: props.totalDays,
    currentTripDays: props.currentTripDays,
    periodMismatch: props.periodMismatch,
  })
)

async function openNotice() {
  if (props.disabled || !dialog.value) return
  if (!dialog.value.open) dialog.value.showModal()
  await nextTick()
  closeButton.value?.focus()
}

function closeNotice() {
  if (dialog.value?.open) dialog.value.close()
}
</script>

<template>
  <div class="w-full sm:w-auto">
    <button
      type="button"
      :disabled="disabled"
      class="flex min-h-12 w-full items-center justify-center rounded-control bg-brand px-5 text-body font-bold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      @click="openNotice"
    >
      {{ label }}
    </button>

    <dialog
      ref="dialog"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="titleId"
      :aria-describedby="descId"
      class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-card bg-surface text-ink shadow-xl backdrop:bg-ink/45"
      @cancel.prevent="closeNotice"
      @click.self="closeNotice"
    >
      <div class="p-6">
        <p class="text-caption font-bold tracking-wider text-brand">공동 일정 적용</p>
        <h2 :id="titleId" class="mt-1.5 text-heading font-bold">
          공동 일정 적용 기능 연결 준비 중
        </h2>
        <p :id="descId" class="mt-2.5 text-body leading-relaxed text-muted">
          공동 일정 적용 기능은 현재 연결 준비 중이에요. 연동이 완료되면 확인 모달에서 변경 사항을
          검토한 뒤 공동 일정에 반영할 수 있어요.
        </p>

        <div
          v-if="periodMismatchInfo.isMismatch"
          class="mt-4 rounded-control bg-canvas px-4 py-3 text-sm text-warning"
        >
          {{ periodMismatchInfo.description }}
        </div>

        <div class="mt-6 flex justify-end">
          <button
            ref="closeButton"
            type="button"
            class="min-h-12 w-full rounded-control bg-brand px-4 text-body font-bold text-white hover:bg-brand-hover"
            @click="closeNotice"
          >
            확인
          </button>
        </div>
      </div>
    </dialog>
  </div>
</template>
