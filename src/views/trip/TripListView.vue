<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { fetchTrips } from '@/api/trip'
import AppIcon from '@/components/common/AppIcon.vue'
import TripCard from '@/components/trip/TripCard.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { getTripErrorMessage } from '@/utils/trip'

const trips = ref([])
const isLoading = ref(true)
const errorMessage = ref('')
const hasNext = ref(false)
const totalElements = ref(0)
let nextPage = 0
let controller = null

async function loadTrips() {
  if (controller) return
  const request = new AbortController()
  controller = request
  isLoading.value = true
  errorMessage.value = ''
  try {
    const data = await fetchTrips({ page: nextPage, size: 20, signal: request.signal })
    if (request.signal.aborted) return
    // Offset pages can overlap if another room receives a message between requests.
    const seen = new Set(trips.value.map((trip) => trip.tripId))
    trips.value.push(...data.items.filter((trip) => !seen.has(trip.tripId)))
    totalElements.value = data.totalElements
    hasNext.value = data.hasNext
    nextPage = data.page + 1
  } catch (error) {
    if (!request.signal.aborted) {
      errorMessage.value = getTripErrorMessage(
        error,
        '여행 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
      )
    }
  } finally {
    if (!request.signal.aborted) isLoading.value = false
    controller = null
  }
}

onMounted(loadTrips)
onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <div>
    <TripMockNotice />
    <section aria-labelledby="trip-list-title">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="trip-list-title" class="text-heading font-bold">함께 준비하는 여행</h2>
          <p class="mt-2 text-sm text-muted">
            {{
              trips.length
                ? `참여 중인 여행 ${totalElements}개`
                : '동행과 함께 새로운 여행을 계획해 보세요.'
            }}
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            :to="{ name: 'trip-invitations' }"
            class="inline-flex min-h-12 items-center rounded-control border border-border px-4 text-sm font-bold text-brand hover:bg-brand-soft"
          >
            초대 관리
          </RouterLink>
          <RouterLink
            :to="{ name: 'trip-create' }"
            class="inline-flex min-h-12 items-center justify-center gap-2 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          >
            <span class="text-xl" aria-hidden="true">+</span> 새 여행
          </RouterLink>
        </div>
      </div>

      <div v-if="trips.length" class="mt-6 grid gap-4 xl:grid-cols-2">
        <TripCard v-for="trip in trips" :key="trip.tripId" :trip="trip" />
      </div>
      <div
        v-if="isLoading && !trips.length"
        role="status"
        class="mt-6 rounded-card bg-canvas px-6 py-16 text-center text-muted"
      >
        여행 목록을 불러오는 중이에요.
      </div>
      <div v-if="errorMessage" class="mt-6 rounded-card border border-border p-6 text-center">
        <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
        <button
          type="button"
          class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 font-semibold text-brand hover:bg-brand hover:text-white"
          :disabled="isLoading"
          @click="loadTrips"
        >
          다시 시도
        </button>
      </div>
      <div
        v-if="!isLoading && !errorMessage && !trips.length"
        class="mt-8 flex min-h-[45dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
      >
        <span
          class="mb-5 inline-flex size-16 items-center justify-center rounded-2xl bg-brand-soft text-brand"
          ><AppIcon name="trip" class="size-8"
        /></span>
        <h3 class="text-heading font-bold">아직 함께하는 여행이 없어요</h3>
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
          class="min-h-12 rounded-control border border-border px-6 text-sm font-semibold text-brand hover:bg-brand-soft"
          @click="loadTrips"
        >
          여행 더 불러오기
        </button>
      </div>
    </section>
  </div>
</template>
