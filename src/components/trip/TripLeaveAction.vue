<script setup>
import { computed, onBeforeUnmount, ref, useId } from 'vue'
import { leaveTrip } from '@/api/trip'
import { useAuthStore } from '@/stores/auth'
import { useChatNotificationsStore } from '@/stores/chatNotifications'
import { getTripErrorMessage } from '@/utils/trip'

const props = defineProps({
  trip: { type: Object, required: true },
  context: {
    type: String,
    default: 'trip',
    validator: (value) => ['trip', 'chat', 'list'].includes(value),
  },
})
const emit = defineEmits(['left'])

const auth = useAuthStore()
const notifications = useChatNotificationsStore()
const dialog = ref(null)
const cancelButton = ref(null)
const titleId = useId()
const messageId = useId()
const isLeaving = ref(false)
const errorMessage = ref('')
const isList = computed(() => props.context === 'list')
const triggerLabel = computed(
  () =>
    ({
      trip: '여행방 나가기',
      chat: '채팅방 나가기',
      list: '내 여행에서 삭제',
    })[props.context]
)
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
  const { tripId, title } = props.trip
  const sessionRevision = auth.sessionRevision
  isLeaving.value = true
  errorMessage.value = ''
  try {
    await leaveTrip(tripId)
    if (auth.sessionRevision !== sessionRevision) return
    notifications.removeTrip(tripId)
    if (!isActive) return
    dialog.value.close()
    emit('left', { tripId, title })
  } catch (error) {
    if (!isActive) return
    errorMessage.value = getTripErrorMessage(
      error,
      error.response
        ? '여행방에서 나가지 못했어요. 다시 시도해 주세요.'
        : '이탈 결과를 확인하지 못했어요. 목록에서 상태를 확인한 뒤 다시 시도해 주세요.'
    )
  } finally {
    if (isActive) isLeaving.value = false
  }
}

onBeforeUnmount(() => {
  isActive = false
  dialog.value?.close()
})
</script>

<template>
  <div>
    <button
      type="button"
      :aria-label="`${triggerLabel} · ${trip.title}`"
      class="min-h-11 rounded-control text-sm"
      :class="
        isList
          ? 'px-1 font-medium text-muted hover:text-danger'
          : 'border border-danger/30 px-4 font-bold text-danger hover:bg-danger/5'
      "
      @click="openDialog"
    >
      {{ triggerLabel }}
    </button>

    <dialog
      ref="dialog"
      :aria-labelledby="titleId"
      :aria-describedby="messageId"
      class="m-auto w-[calc(100%-2rem)] max-w-md rounded-card bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40 sm:p-6"
      @cancel.prevent="closeDialog"
    >
      <h3 :id="titleId" class="text-heading font-bold">
        {{ isList ? '내 여행에서 삭제할까요?' : '여행방에서 나갈까요?' }}
      </h3>
      <p :id="messageId" class="mt-3 text-body text-muted [overflow-wrap:anywhere]">
        ‘{{ trip.title }}’에서 나가며, 내 여행과 채팅 목록에서 이 여행방이 사라져요.
        <span class="mt-2 block font-semibold text-danger">
          나가는 시점에 마지막 멤버라면 여행방과 공동 일정이 삭제돼요.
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
          {{ isLeaving ? '처리 중…' : isList ? '삭제' : '나가기' }}
        </button>
      </div>
    </dialog>
  </div>
</template>
