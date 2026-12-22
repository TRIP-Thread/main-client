<script setup>
import { onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { shareChatMessage } from '@/api/chat'
import { fetchTrips, isTripMockEnabled } from '@/api/trip'
import AppIcon from '@/components/common/AppIcon.vue'
import { createTripShareController } from '@/composables/tripShareController'
import { formatTripDate } from '@/utils/trip'

const props = defineProps({ target: { type: Object, required: true } })
const emit = defineEmits(['close', 'shared'])
const dialog = ref(null)
const titleId = useId()
const radioName = useId()
const share = createTripShareController({ fetchTrips, shareChatMessage })
const {
  trips,
  selectedTrip,
  isLoading,
  isSubmitting,
  loadError,
  shareError,
  outcomeUnknown,
  hasNext,
  canShare,
} = share

function close() {
  if (!isSubmitting.value) emit('close')
}

async function submit() {
  const trip = await share.submit(props.target)
  if (!trip) return
  emit('shared', trip)
  emit('close')
}

onMounted(() => {
  dialog.value.showModal()
  if (!isTripMockEnabled) share.loadMore()
})

onBeforeUnmount(() => {
  share.close()
  dialog.value?.close()
})
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    class="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-card bg-surface p-5 text-ink backdrop:bg-ink/45 sm:p-6"
    @cancel.prevent="close"
    @click.self="close"
  >
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h2 :id="titleId" class="text-heading font-bold">여행방에 공유</h2>
        <p v-if="target.label" class="mt-1 text-sm text-muted [overflow-wrap:anywhere]">
          {{ target.label }}
        </p>
      </div>
      <button
        type="button"
        autofocus
        aria-label="공유 창 닫기"
        :disabled="isSubmitting"
        class="icon-button"
        @click="close"
      >
        <AppIcon name="close" />
      </button>
    </div>

    <p v-if="isTripMockEnabled" class="mt-4 text-sm text-muted">
      여행방 공유는 실제 서버에 연결한 상태에서 사용할 수 있어요.
    </p>
    <template v-else>
      <form v-if="trips.length" class="mt-4 space-y-3" @submit.prevent="submit">
        <fieldset :disabled="isSubmitting">
          <legend class="mb-2 text-sm font-bold">공유할 여행방</legend>
          <ul class="space-y-2">
            <li v-for="trip in trips" :key="trip.tripId">
              <label
                class="flex min-h-12 items-center gap-3 rounded-control border border-border px-3 py-2 has-checked:border-brand has-checked:bg-brand-soft"
              >
                <input
                  type="radio"
                  :name="radioName"
                  :checked="String(selectedTrip?.tripId) === String(trip.tripId)"
                  class="size-4 shrink-0 accent-brand"
                  @change="share.selectTrip(trip)"
                />
                <span class="min-w-0">
                  <span class="block font-semibold [overflow-wrap:anywhere]">{{ trip.title }}</span>
                  <span class="text-caption text-muted"
                    >{{ formatTripDate(trip.startDate) }} – {{ formatTripDate(trip.endDate) }}</span
                  >
                </span>
              </label>
            </li>
          </ul>
        </fieldset>

        <p v-if="shareError" role="alert" class="text-sm text-danger">{{ shareError }}</p>
        <RouterLink
          v-if="outcomeUnknown"
          :to="{ name: 'chat-room', params: { tripId: selectedTrip.tripId } }"
          class="inline-flex min-h-11 items-center text-sm font-bold text-brand hover:underline"
          @click="close"
        >
          선택한 채팅방에서 확인
        </RouterLink>
        <button
          type="submit"
          :disabled="!canShare"
          class="min-h-11 w-full rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-50"
        >
          {{ isSubmitting ? '공유 중…' : shareError ? '다시 시도' : '공유하기' }}
        </button>
      </form>

      <p v-if="isLoading" role="status" class="mt-3 text-sm text-muted">
        여행방을 불러오는 중이에요.
      </p>
      <template v-else-if="loadError">
        <p role="alert" class="mt-3 text-sm text-danger">{{ loadError }}</p>
        <button
          type="button"
          :disabled="isSubmitting"
          class="mt-2 min-h-11 px-2 text-sm font-bold text-brand disabled:opacity-50"
          @click="share.loadMore"
        >
          여행방 다시 불러오기
        </button>
      </template>
      <template v-else-if="!trips.length && !hasNext">
        <p class="mt-3 text-sm text-muted">
          참여 중인 여행방이 없어요. 먼저 여행방을 만들어 주세요.
        </p>
        <RouterLink
          :to="{ name: 'trip-create' }"
          class="mt-3 inline-flex min-h-11 items-center rounded-control bg-brand px-4 text-sm font-bold text-white"
          @click="close"
        >
          새 여행방 만들기
        </RouterLink>
      </template>
      <button
        v-else-if="hasNext && trips.length"
        type="button"
        :disabled="isSubmitting"
        class="mt-2 min-h-11 px-2 text-sm font-bold text-brand disabled:opacity-50"
        @click="share.loadMore"
      >
        여행방 더 불러오기
      </button>
    </template>
  </dialog>
</template>
