<script setup>
import { computed, ref } from 'vue'
import { getPeriodMismatchInfo } from '@/utils/ai'
import { compareItineraries, summarizeRoute } from '@/utils/itineraryComparison'
import AiComparisonMaps from './AiComparisonMaps.vue'

const props = defineProps({
  sources: { type: Array, required: true },
  labels: { type: Array, required: true },
  current: Boolean,
})
const selectedDay = ref(null)
const scroller = ref(null)
function selectDay(day) {
  selectedDay.value = day
  scroller.value.scrollTop = 0
}
const comparison = computed(() => compareItineraries(...props.sources))
const rows = computed(() => comparison.value.rows.filter(matchesDay))
const routes = computed(() => comparison.value.pair.map((days) => days.filter(matchesDay)))
const stats = computed(() => routes.value.map(summarizeRoute))
const currentDays = computed(() =>
  props.current ? props.sources[0].totalDays : props.sources[1].currentTripDays
)
const notices = computed(() =>
  props.sources.map(
    (source) =>
      getPeriodMismatchInfo({ totalDays: source.totalDays, currentTripDays: currentDays.value })
        .description
  )
)
const changed = computed(
  () =>
    rows.value.filter((row) =>
      row.sides.some((places) => !places || places.some((place) => place.difference))
    ).length
)

function matchesDay(day) {
  return selectedDay.value === null || day.dayNumber === selectedDay.value
}
function formatDistance(value) {
  if (value === null) return '거리 정보 없음'
  if (value > 0 && value < 0.1) return '0.1km 미만'
  return value.toFixed(1) + 'km'
}
</script>

<template>
  <div
    ref="scroller"
    class="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-5 sm:px-6"
  >
    <div
      class="sticky top-0 z-20 flex gap-2 overflow-x-auto bg-surface py-3"
      role="group"
      aria-label="비교 날짜"
    >
      <button
        class="date"
        type="button"
        :aria-pressed="selectedDay === null"
        @click="selectDay(null)"
      >
        전체
      </button>
      <button
        v-for="row in comparison.rows"
        :key="row.dayNumber"
        type="button"
        class="date"
        :aria-pressed="selectedDay === row.dayNumber"
        @click="selectDay(row.dayNumber)"
      >
        DAY {{ row.dayNumber }}
      </button>
    </div>
    <div class="grid grid-cols-2 gap-3">
      <div v-for="(source, i) in sources" :key="i" class="min-w-0">
        <span
          class="inline-block rounded-md px-2 py-1 text-caption font-bold text-white"
          :class="i === 0 ? 'bg-brand' : 'bg-ink'"
          >{{ labels[i] }}</span
        >
        <h3 class="mt-2 text-body font-bold sm:text-lg">{{ source.title || '현재 공동 일정' }}</h3>
        <p class="mt-1 text-sm text-muted">
          <span v-if="selectedDay === null">{{ source.totalDays }}일 · </span>
          <strong class="text-ink">{{ stats[i].count }}곳</strong> ·
          {{ formatDistance(stats[i].distance) }}
        </p>
        <p v-if="selectedDay === null" class="mt-1 text-caption text-muted">
          하루 최대 {{ stats[i].maxCount }}곳 · {{ source.candidates ? '후보지' : '추천 제외' }}
          {{ (source.candidates ?? source.omittedPlaces)?.length ?? 0 }}곳
        </p>
      </div>
    </div>
    <p
      v-for="(notice, i) in notices"
      v-show="notice"
      :key="i"
      class="text-sm font-semibold text-warning"
    >
      {{ labels[i] }} {{ notice }}
    </p>
    <AiComparisonMaps
      v-if="stats.some((s) => s.count > s.missing)"
      :routes="routes"
      :labels="labels"
    />
    <p class="text-caption text-muted">
      거리는 같은 날 방문하는 장소 사이의 직선거리 합계예요. 실제 이동 거리와 다를 수 있어요.
      <span v-if="stats.some((s) => s.missing)"
        >좌표가 없는 장소는 지도에서 제외하고 해당 안의 거리 합계는 표시하지 않아요.</span
      >
    </p>
    <p
      role="status"
      class="rounded-control bg-brand-soft px-3 py-2.5 text-sm font-semibold text-brand-hover"
    >
      {{
        !changed
          ? '두 일정의 방문 장소와 순서가 같아요.'
          : selectedDay
            ? '이날의 방문 장소나 순서가 달라요.'
            : '전체 ' + rows.length + '일 중 ' + changed + '일의 일정이 달라요.'
      }}
      <span v-if="selectedDay"> 적용할 때는 전체 일정이 변경돼요.</span>
    </p>
    <section v-for="row in rows" :key="row.dayNumber" class="border-t border-border pt-3">
      <h4 class="font-bold">
        DAY {{ row.dayNumber }}
        <span v-if="row.dayNumber > currentDays" class="text-caption text-warning"
          >적용 시 후보지로 이동</span
        >
      </h4>
      <div class="mt-2 grid grid-cols-2 divide-x divide-border">
        <div v-for="(places, i) in row.sides" :key="i" class="min-w-0 first:pr-3 last:pl-3">
          <p class="text-caption font-bold text-muted">
            {{ labels[i] }} · {{ places ? places.length + '곳' : '기간 밖' }}
          </p>
          <p v-if="places?.length === 0" class="mt-2 text-sm text-muted">자유 일정</p>
          <ol class="space-y-2 pt-2">
            <li v-for="place in places" :key="place.id" class="flex items-start gap-1.5 text-sm">
              <span
                class="grid size-5 shrink-0 place-items-center rounded-full bg-canvas text-caption font-bold"
                >{{ place.order }}</span
              >
              <div class="min-w-0">
                <p class="font-semibold">{{ place.name }}</p>
                <p v-if="place.difference" class="text-caption font-bold text-brand">
                  {{ place.difference
                  }}<template v-if="place.otherDay">
                    · {{ labels[1 - i] }} DAY {{ place.otherDay }}</template
                  >
                </p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </section>
    <template v-if="selectedDay === null">
      <div v-for="(source, i) in sources" :key="i">
        <p
          v-if="source.candidates?.length || source.omittedPlaces?.length"
          class="rounded-control bg-canvas p-3 text-sm text-muted"
        >
          <strong>{{ labels[i] }} {{ source.candidates ? '후보지' : '추천 제외' }}</strong> ·
          {{ (source.candidates ?? source.omittedPlaces).map((place) => place.name).join(', ') }}
        </p>
      </div>
    </template>
  </div>
</template>

<style scoped>
.date {
  flex: none;
  min-height: 44px;
  padding: 0 14px;
  border-radius: var(--radius-control);
  font-size: 14px;
  font-weight: 700;
  color: var(--color-muted);
  background: var(--color-canvas);
  outline-offset: -3px;
}
.date[aria-pressed='true'] {
  background: var(--color-brand);
  color: white;
}
</style>
