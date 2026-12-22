<script setup>
import { onBeforeUnmount, watch } from 'vue'
import { fetchSharedPlaces } from '@/api/chat'
import { fetchTripDetail } from '@/api/trip'
import ChatPlaceCard from '@/components/chat/ChatPlaceCard.vue'
import PlanPlaceDialog from '@/components/plan/PlanPlaceDialog.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { createSharedPlacesController } from '@/composables/sharedPlacesController'
import { useChatPlanPlaces } from '@/composables/useChatPlanPlaces'

const props = defineProps({ tripId: { type: String, required: true } })
const list = createSharedPlacesController({ fetchSharedPlaces, fetchTripDetail })
const { trip, places, isLoading, errorMessage, canRetry, hasNext } = list
const { action, registrations, feedback, openAction, updateRegistrations, reset } =
  useChatPlanPlaces()
const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  dateStyle: 'short',
  timeStyle: 'short',
})
function sharedTime(value) {
  return Number.isFinite(Date.parse(value))
    ? dateFormat.format(new Date(value))
    : '공유 시각 확인 필요'
}

function refreshPlaces() {
  reset()
  return list.refresh()
}

watch(
  () => props.tripId,
  (tripId) => {
    reset()
    list.open(tripId)
  },
  { immediate: true }
)
onBeforeUnmount(list.close)
</script>

<template>
  <div>
    <TripMockNotice />
    <section aria-labelledby="shared-places-title">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h2 id="shared-places-title" class="text-heading font-bold">공유 장소 모아보기</h2>
          <p v-if="trip" class="mt-2 text-body font-semibold [overflow-wrap:anywhere]">
            {{ trip.title }}
          </p>
          <p class="mt-1 text-sm text-muted">함께 공유한 장소를 최근 공유순으로 모았어요.</p>
        </div>
        <button
          v-if="trip"
          type="button"
          :disabled="isLoading"
          class="min-h-11 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand disabled:opacity-60"
          @click="refreshPlaces"
        >
          새로고침
        </button>
      </div>
      <p v-if="feedback" role="status" class="mt-3 text-sm font-semibold text-brand">
        {{ feedback }}
      </p>
      <ul v-if="places.length" class="mt-5 grid gap-4 md:grid-cols-2" aria-label="공유 장소 목록">
        <li v-for="place in places" :key="place.placeId" class="min-w-0">
          <ChatPlaceCard
            :place="place"
            :trip-id="tripId"
            :registrations="registrations"
            from-shared-places
            @plan-action="openAction"
          />
          <p class="mt-1 px-3 text-caption text-muted">
            최근 공유
            <time :datetime="place.lastSharedAt">{{ sharedTime(place.lastSharedAt) }}</time>
          </p>
        </li>
      </ul>
      <p
        v-if="isLoading"
        role="status"
        class="mt-5 rounded-card bg-canvas p-6 text-center text-muted"
      >
        공유된 장소를 불러오는 중이에요.
      </p>
      <div v-else-if="errorMessage" class="mt-5 rounded-card border border-border p-6 text-center">
        <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
        <button
          v-if="canRetry"
          type="button"
          class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand"
          @click="list.loadMore"
        >
          다시 시도
        </button>
      </div>
      <p
        v-else-if="!places.length"
        class="mt-5 rounded-card bg-canvas p-8 text-center text-body text-muted"
      >
        아직 공유된 장소가 없어요.
      </p>
      <div v-else-if="hasNext" class="mt-5 text-center">
        <button
          type="button"
          class="min-h-11 rounded-control border border-border px-5 text-sm font-bold text-brand hover:bg-brand-soft"
          @click="list.loadMore"
        >
          장소 더 불러오기
        </button>
      </div>
    </section>
    <PlanPlaceDialog
      v-if="action"
      v-bind="action"
      :fixed-trip-id="tripId"
      @snapshot="updateRegistrations"
      @completed="feedback = $event"
      @close="action = null"
    />
  </div>
</template>
