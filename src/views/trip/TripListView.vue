<script setup>
import { ref } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import TripCard from '@/components/trip/TripCard.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { useTripList } from '@/composables/useTripList'

const {
  trips,
  isLoading,
  isRefreshing,
  errorMessage,
  hasNext,
  totalElements,
  loadTrips,
  removeTrip,
} = useTripList('여행 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
const leftTripTitle = ref('')

function handleTripLeft({ tripId, title }) {
  leftTripTitle.value = title
  return removeTrip(tripId)
}
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <TripMockNotice />
    <section aria-labelledby="trip-list-title">
      <div
        class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border pb-3"
      >
        <h2 id="trip-list-title" class="text-base font-semibold text-ink">
          {{ trips.length ? `전체 ${totalElements}개` : '여행 목록' }}
        </h2>
        <div class="flex flex-wrap items-center gap-2">
          <RouterLink
            :to="{ name: 'trip-invitations' }"
            class="inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-muted hover:text-brand"
            >초대 관리</RouterLink
          >
          <RouterLink
            :to="{ name: 'trip-create' }"
            class="inline-flex min-h-11 items-center justify-center gap-1 rounded-control bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-hover"
            ><AppIcon name="plus" class="size-4" />새 여행</RouterLink
          >
        </div>
      </div>

      <p
        v-if="leftTripTitle"
        role="status"
        class="mt-4 rounded-control bg-brand-soft px-4 py-3 text-sm font-semibold text-brand [overflow-wrap:anywhere]"
      >
        ‘{{ leftTripTitle }}’에서 나갔어요.
      </p>
      <div v-if="trips.length" class="divide-y divide-border border-b border-border">
        <TripCard v-for="trip in trips" :key="trip.tripId" :trip="trip" @left="handleTripLeft" />
      </div>
      <div
        v-if="isLoading && !trips.length"
        role="status"
        class="px-6 py-16 text-center text-sm text-muted"
      >
        여행 목록을 불러오는 중이에요.
      </div>
      <div v-if="errorMessage" class="mt-6 rounded-card border border-border p-6 text-center">
        <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
        <button
          type="button"
          class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 font-semibold text-brand hover:bg-brand hover:text-white"
          :disabled="isLoading || isRefreshing"
          @click="loadTrips"
        >
          다시 시도
        </button>
      </div>
      <div
        v-if="!isLoading && !errorMessage && !trips.length"
        class="flex min-h-[40dvh] flex-col items-center justify-center px-6 py-12 text-center"
      >
        <span class="mb-4 inline-flex size-12 items-center justify-center text-muted"
          ><AppIcon name="trip" class="size-8"
        /></span>
        <h3 class="text-lg font-bold">아직 함께하는 여행이 없어요</h3>
        <p class="mt-3 text-body text-muted">여행 이름과 기간을 정하고 첫 여행을 만들어 보세요.</p>
        <RouterLink
          :to="{ name: 'trip-create' }"
          class="mt-6 rounded-control bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-hover"
          >첫 여행 만들기</RouterLink
        >
      </div>
      <div v-if="trips.length && !errorMessage" class="mt-6 text-center">
        <p v-if="isLoading" role="status" class="py-3 text-sm text-muted">
          여행을 더 불러오는 중이에요.
        </p>
        <button
          v-else-if="hasNext"
          type="button"
          :disabled="isRefreshing"
          class="min-h-12 rounded-control border border-border px-6 text-sm font-semibold text-brand hover:bg-brand-soft"
          @click="loadTrips"
        >
          여행 더 불러오기
        </button>
      </div>
    </section>
  </div>
</template>
