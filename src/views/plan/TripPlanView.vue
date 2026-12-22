<script setup>
import { shallowRef, ref, watch } from 'vue'
import { fetchPlan } from '@/api/plan'
import PlanPlaceList from '@/components/plan/PlanPlaceList.vue'
import { formatTripDate, getTripErrorMessage } from '@/utils/trip'

const props = defineProps({
  tripId: { type: String, required: true },
})

const plan = shallowRef(null)
const isLoading = ref(false)
const errorMessage = ref('')
const canRetry = ref(false)
const reloadCount = ref(0)

watch(
  [() => props.tripId, reloadCount],
  async ([tripId], _, onCleanup) => {
    const request = new AbortController()
    onCleanup(() => request.abort())
    plan.value = null
    errorMessage.value = ''
    isLoading.value = true
    try {
      const data = await fetchPlan(tripId, { signal: request.signal })
      if (!request.signal.aborted) plan.value = data
    } catch (error) {
      if (request.signal.aborted) return
      const status = error.response?.status
      canRetry.value = ![401, 403, 404].includes(status)
      errorMessage.value = getTripErrorMessage(error, '공동 일정을 불러오지 못했어요.')
    } finally {
      if (!request.signal.aborted) isLoading.value = false
    }
  },
  { immediate: true }
)
</script>

<template>
  <p v-if="isLoading" role="status" class="rounded-card bg-canvas p-6 text-center text-muted">
    공동 일정을 불러오는 중이에요.
  </p>
  <div v-else-if="errorMessage" class="rounded-card border border-border p-6 text-center">
    <p role="alert" class="text-danger">{{ errorMessage }}</p>
    <button
      v-if="canRetry"
      type="button"
      class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 font-semibold text-brand"
      @click="reloadCount++"
    >
      다시 시도
    </button>
  </div>
  <div v-else-if="plan" class="mx-auto max-w-4xl space-y-5">
    <section class="rounded-card bg-brand-soft p-5 sm:p-6" aria-labelledby="plan-period">
      <h2 id="plan-period" class="text-heading font-bold">여행 기간</h2>
      <p class="mt-2 text-body text-ink">
        <time :datetime="plan.startDate">{{ formatTripDate(plan.startDate) }}</time>
        <span aria-hidden="true"> – </span><span class="sr-only">부터 </span>
        <time :datetime="plan.endDate">{{ formatTripDate(plan.endDate) }}</time>
        <span> · {{ plan.totalDays }}일</span>
      </p>
    </section>

    <section class="rounded-card border border-border p-5 sm:p-6" aria-labelledby="plan-candidates">
      <h2 id="plan-candidates" class="text-heading font-bold">후보지</h2>
      <PlanPlaceList :places="plan.candidates" class="mt-1" />
    </section>

    <section
      v-for="day in plan.days"
      :key="day.dayNumber"
      class="rounded-card border border-border p-5 sm:p-6"
      :aria-labelledby="`plan-day-${day.dayNumber}`"
    >
      <h2 :id="`plan-day-${day.dayNumber}`" class="flex flex-wrap items-baseline gap-2">
        <span class="text-heading font-bold">DAY {{ day.dayNumber }}</span>
        <time :datetime="day.date" class="text-sm text-muted">{{ formatTripDate(day.date) }}</time>
      </h2>
      <PlanPlaceList :places="day.places" ordered class="mt-1" />
    </section>
  </div>
</template>
