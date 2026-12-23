<script setup>
import { computed, ref, useId, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import KakaoDirectionsLink from '@/components/place/KakaoDirectionsLink.vue'
import DrivingRouteSummary from '@/components/plan/DrivingRouteSummary.vue'
import { useDayRouteMap } from '@/composables/useDayRouteMap'
import { buildDayRoute, dayColor } from '@/utils/dayRoute'
import { getPlaceCategoryLabel } from '@/utils/place'

const props = defineProps({
  days: { type: Array, required: true },
  routes: { type: Object, default: null },
})
const heading = useId()
// 외부 지도 사용 중 브라우저가 탭을 다시 로드해도 이 방문 기록의 선택만 복원한다.
const saved = window.history.state?.dayRoute
const expanded = ref(saved?.expanded !== false)
const selectedDay = ref(props.days.find((day) => day.dayNumber === saved?.day)?.dayNumber ?? null)
const container = ref(null)
const hasPlaces = computed(() => props.days.some((day) => day.places.length))
const showRoads = ref(true)
const route = computed(() =>
  buildDayRoute(props.days, selectedDay.value, showRoads.value ? props.routes : null)
)
const visibleRoutes = computed(() =>
  props.days
    .filter((day) => selectedDay.value === null || day.dayNumber === selectedDay.value)
    .map((day) => props.routes?.[day.dayNumber])
    .filter(Boolean)
)
const loading = computed(() => visibleRoutes.value.some((day) => day.loading))
const total = computed(() => {
  const days = visibleRoutes.value
  if (!days.length || days.some((day) => !day.result)) return null
  return {
    distanceMeters: days.reduce((sum, day) => sum + day.result.distanceMeters, 0),
    durationSeconds: days.reduce((sum, day) => sum + day.result.durationSeconds, 0),
  }
})
const activeIndex = ref(
  Math.max(
    0,
    route.value.stops.findIndex((stop) => stop.place.placeId === saved?.placeId)
  )
)
const active = computed(() => route.value.stops[activeIndex.value])
const { status, select, retry } = useDayRouteMap(container, route, activeIndex)

watch(
  () => props.days,
  (days) => {
    if (!days.some((day) => day.dayNumber === selectedDay.value)) selectedDay.value = null
  }
)
watch(route, (next, previous) => {
  const placeId = previous.stops[activeIndex.value]?.place.placeId
  activeIndex.value = Math.max(
    0,
    next.stops.findIndex((stop) => stop.place.placeId === placeId)
  )
})
watch([selectedDay, active, expanded], ([day, stop, open]) => {
  const dayRoute = { day, placeId: stop?.place.placeId, expanded: open }
  window.history.replaceState({ ...window.history.state, dayRoute }, '')
})
</script>

<template>
  <section v-if="hasPlaces" :aria-labelledby="heading">
    <div class="flex items-center justify-between gap-2">
      <h2 :id="heading" class="flex items-center gap-2 text-lg font-bold">
        <AppIcon name="pin" class="size-5 text-brand" />여행 동선
      </h2>
      <button
        type="button"
        class="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-brand"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? '지도 접기' : '지도 보기' }}
        <AppIcon name="chevron" class="size-4" :class="expanded ? '-rotate-90' : 'rotate-90'" />
      </button>
    </div>
    <div v-if="expanded">
      <div role="group" aria-label="지도에 표시할 날짜" class="flex gap-2 overflow-x-auto py-2">
        <button
          class="day-filter"
          type="button"
          :aria-pressed="selectedDay === null"
          @click="selectedDay = null"
        >
          전체
        </button>
        <button
          v-for="day in days"
          :key="day.dayNumber"
          type="button"
          class="day-filter"
          :aria-pressed="selectedDay === day.dayNumber"
          @click="selectedDay = day.dayNumber"
        >
          <span
            class="size-2.5 rounded-full"
            :style="{ backgroundColor: dayColor(day.dayNumber) }"
          />
          DAY {{ day.dayNumber }}
        </button>
      </div>
      <div
        v-if="visibleRoutes.length"
        class="mb-1 flex flex-wrap items-center justify-between gap-x-2 text-sm"
      >
        <div role="status" class="flex flex-wrap items-center gap-2 py-2">
          <template v-if="total">
            <span class="font-semibold"
              >{{ selectedDay === null ? '전체' : 'DAY ' + selectedDay }} 자동차 이동</span
            >
            <DrivingRouteSummary :route="total" />
          </template>
          <span v-else-if="loading" class="text-muted">자동차 경로를 불러오는 중이에요.</span>
          <span v-else-if="showRoads" class="text-muted"
            >경로를 찾지 못한 구간은 점선으로 표시해요.</span
          >
        </div>
        <button
          v-if="visibleRoutes.some((day) => day.result)"
          type="button"
          class="min-h-11 text-sm font-semibold text-brand hover:text-brand-hover"
          @click="showRoads = !showRoads"
        >
          {{ showRoads ? '직선 보기' : '도로 보기' }}
        </button>
      </div>
      <div
        v-if="route.stops.length"
        class="mt-1 overflow-hidden rounded-card border border-border bg-surface"
      >
        <div class="relative isolate h-64 bg-canvas sm:h-80">
          <div
            ref="container"
            class="size-full"
            role="group"
            aria-label="날짜별 방문 순서 지도"
          ></div>
          <div
            v-if="status !== 'ready'"
            role="status"
            class="absolute inset-0 z-10 grid place-content-center justify-items-center gap-2 bg-canvas p-5 text-center text-sm text-muted"
          >
            <template v-if="status === 'error'">
              지도를 불러오지 못했어요. 아래 일정에서 장소를 확인해 주세요.
              <button type="button" class="min-h-11 px-4 font-bold text-brand" @click="retry">
                지도 다시 불러오기
              </button>
            </template>
            <template v-else>지도를 불러오는 중이에요.</template>
          </div>
        </div>
        <div
          v-if="active && status === 'ready'"
          class="flex flex-wrap items-center gap-2 px-3 py-2 sm:px-4"
        >
          <span
            class="grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
            :style="{ backgroundColor: active.color }"
          >
            {{ active.order }}
          </span>
          <div aria-live="polite" aria-atomic="true" class="min-w-0 flex-1">
            <p class="text-caption font-semibold text-muted">
              DAY {{ active.dayNumber }} ·
              {{ getPlaceCategoryLabel(active.place.category, '장소') }}
            </p>
            <RouterLink
              :to="{ name: 'place-detail', params: { placeId: active.place.placeId } }"
              class="flex w-fit max-w-full items-center text-body font-bold hover:text-brand"
            >
              <span class="truncate">{{ active.place.name }}</span>
              <AppIcon name="chevron" class="size-4" />
            </RouterLink>
          </div>
          <KakaoDirectionsLink
            :place="active.place"
            class="order-last w-full sm:order-none sm:w-auto"
          />
          <div v-if="route.stops.length > 1" class="flex">
            <button
              type="button"
              aria-label="이전 장소"
              class="grid size-11 place-items-center disabled:opacity-30"
              :disabled="activeIndex === 0"
              @click="select(activeIndex - 1)"
            >
              <AppIcon name="back" class="size-5" />
            </button>
            <button
              type="button"
              aria-label="다음 장소"
              class="grid size-11 place-items-center disabled:opacity-30"
              :disabled="activeIndex === route.stops.length - 1"
              @click="select(activeIndex + 1)"
            >
              <AppIcon name="chevron" class="size-5" />
            </button>
          </div>
        </div>
      </div>
      <p v-else role="status" class="rounded-control bg-canvas p-5 text-center text-sm text-muted">
        {{
          route.missing
            ? '위치 정보가 없어 지도를 표시할 수 없어요.'
            : '이날은 방문할 장소가 없어요.'
        }}
      </p>
      <p v-if="route.stops.length && status === 'ready'" class="mt-2 text-caption text-muted">
        <span v-if="visibleRoutes.length && showRoads && total"
          >조회 시점의 예상 운전 시간이며, 장소 체류 시간은 제외해요.</span
        >
        <span v-else-if="route.lines.length && (!routes || !showRoads)"
          >선은 방문 순서를 나타내며 실제 이동 경로와 다를 수 있어요.</span
        >
        <span v-if="route.missing">
          위치를 확인할 수 없는 {{ route.missing }}곳은 지도에서 제외했어요.</span
        >
      </p>
    </div>
  </section>
</template>

<style scoped>
.day-filter {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
  min-height: 2.75rem;
  padding: 0 0.875rem;
  font-size: 0.875rem;
  font-weight: 600;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-control);
  outline-offset: -3px;
}
.day-filter[aria-pressed='true'] {
  border-color: var(--color-brand);
  color: var(--color-brand-hover);
  background: var(--color-brand-soft);
}
:deep(.route-marker) {
  display: grid;
  place-items: center;
  min-width: 32px;
  height: 32px;
  padding: 0 5px;
  border: 2px solid white;
  border-radius: 999px;
  color: white;
  font: 700 14px/1 var(--font-sans);
  box-shadow: 0 2px 5px rgb(25 43 44 / 30%);
}
:deep(.route-marker[aria-pressed='true']) {
  box-shadow:
    0 0 0 3px var(--color-ink),
    0 3px 8px rgb(25 43 44 / 35%);
}
</style>
