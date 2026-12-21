<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { leaveTrip } from '@/api/trip'
import { getTripErrorMessage } from '@/utils/trip'

const props = defineProps({
  trip: { type: Object, required: true },
})
const emit = defineEmits(['left'])

const dialog = ref(null)
const cancelButton = ref(null)
const isLeaving = ref(false)
const errorMessage = ref('')
let isActive = true

function openDialog() {
  errorMessage.value = ''
  dialog.value.showModal()
  cancelButton.value.focus()
}

function closeDialog() {
  if (!isLeaving.value) dialog.value.close()
}

async function confirmLeave() {
  if (isLeaving.value) return
  isLeaving.value = true
  errorMessage.value = ''
  try {
    await leaveTrip(props.trip.tripId)
    if (!isActive) return
    dialog.value.close()
    emit('left')
  } catch (error) {
    if (!isActive) return
    errorMessage.value = getTripErrorMessage(
      error,
      error.response
        ? '여행방에서 나가지 못했어요. 다시 시도해 주세요.'
        : '나가기 결과를 확인하지 못했어요. 내 여행 목록에서 상태를 확인해 주세요.'
    )
  } finally {
    if (isActive) isLeaving.value = false
  }
}

onBeforeUnmount(() => {
  isActive = false
})
</script>

<template>
  <div>
    <button
      type="button"
      class="min-h-11 rounded-control border border-danger/30 px-4 text-sm font-bold text-danger hover:bg-danger/5"
      @click="openDialog"
    >
      여행방 나가기
    </button>

    <dialog
      ref="dialog"
      aria-labelledby="trip-leave-title"
      aria-describedby="trip-leave-message"
      class="m-auto w-[calc(100%-2rem)] max-w-md rounded-card bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40 sm:p-6"
      @cancel.prevent="closeDialog"
    >
      <h3 id="trip-leave-title" class="text-heading font-bold">여행방에서 나갈까요?</h3>
      <p id="trip-leave-message" class="mt-3 text-body text-muted">
        ‘{{ trip.title }}’에서 나가면 내 여행 목록에서 이 여행방이 사라져요.
        <span v-if="trip.members.length === 1" class="mt-2 block font-semibold text-danger">
          마지막 멤버가 나가면 여행방과 공동 일정이 삭제돼요.
        </span>
      </p>
      <p v-if="errorMessage" role="alert" class="mt-4 text-sm text-danger">{{ errorMessage }}</p>
      <div class="mt-5 flex flex-wrap justify-end gap-2">
        <button
          ref="cancelButton"
          type="button"
          :disabled="isLeaving"
          class="min-h-11 rounded-control border border-border px-4 text-sm font-semibold disabled:opacity-60"
          @click="closeDialog"
        >
          취소
        </button>
        <button
          type="button"
          :disabled="isLeaving"
          class="min-h-11 rounded-control bg-danger px-4 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
          @click="confirmLeave"
        >
          {{ isLeaving ? '나가는 중…' : '나가기' }}
        </button>
      </div>
    </dialog>
  </div>
</template>
