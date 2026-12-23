<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { fetchPlan } from '@/api/plan'
import AppIcon from '@/components/common/AppIcon.vue'
import FeedCourseTripList from '@/components/feed/FeedCourseTripList.vue'
import { selectCourseDays } from '@/utils/feed-course'
import { getTripErrorMessage } from '@/utils/trip'

const props = defineProps({
  course: { type: Object, default: null },
  needsReselection: Boolean,
})
const emit = defineEmits(['close', 'apply'])
const dialog = ref(null)
const panel = ref(null)
const trip = ref(props.course && { tripId: props.course.tripId, title: props.course.title })
const plan = ref(null)
const loadError = ref('')
const selectedIds = ref(new Set())
const days = computed(() => plan.value?.days.filter((day) => day.places.length) ?? [])
const places = computed(() => days.value.flatMap((day) => day.places))
const selectedDays = computed(() => selectCourseDays(days.value, selectedIds.value))
const sameTrip = computed(() => !!props.course && trip.value?.tripId === props.course.tripId)
const changed = computed(
  () =>
    sameTrip.value &&
    plan.value &&
    (props.needsReselection || props.course.expectedVersion !== plan.value.planningVersion)
)

function selectionState(items) {
  const count = items.filter(({ placeId }) => selectedIds.value.has(placeId)).length
  return { checked: count === items.length, indeterminate: count > 0 && count < items.length }
}

function togglePlaces(items, checked) {
  for (const { placeId } of items) {
    if (checked) selectedIds.value.add(placeId)
    else selectedIds.value.delete(placeId)
  }
}

function apply() {
  if (!selectedDays.value.length) {
    emit('apply', null)
    return
  }
  emit('apply', {
    tripId: trip.value.tripId,
    title: trip.value.title,
    expectedVersion: plan.value.planningVersion,
    days: selectedDays.value,
  })
}

watch(
  trip,
  async (room, _, onCleanup) => {
    plan.value = null
    loadError.value = ''
    selectedIds.value.clear()
    panel.value?.scrollTo(0, 0)
    panel.value?.focus()
    if (!room) return

    const controller = new AbortController()
    onCleanup(() => controller.abort())
    try {
      const data = await fetchPlan(room.tripId, { signal: controller.signal })
      if (controller.signal.aborted) return
      plan.value = data
      if (sameTrip.value && !changed.value) {
        for (const day of props.course.days) togglePlaces(day.places, true)
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        loadError.value = getTripErrorMessage(error, '공동 일정을 불러오지 못했어요.')
      }
    }
  },
  { immediate: true }
)

onMounted(() => dialog.value.showModal())
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog
    ref="dialog"
    aria-labelledby="course-dialog-title"
    class="m-auto max-h-[88dvh] w-[calc(100%-2rem)] max-w-lg rounded-card bg-surface text-ink backdrop:bg-ink/45"
    @cancel.prevent="emit('close')"
    @click.self="emit('close')"
  >
    <div class="flex max-h-[88dvh] flex-col">
      <header class="flex shrink-0 items-center gap-2 px-5 py-3">
        <button
          v-if="trip"
          type="button"
          class="icon-button -ml-2"
          aria-label="여행방 다시 선택"
          @click="trip = null"
        >
          <AppIcon name="back" />
        </button>
        <h2 id="course-dialog-title" class="min-w-0 flex-1 truncate text-heading font-bold">
          {{ trip ? trip.title : '여행 코스 첨부' }}
        </h2>
        <button
          type="button"
          autofocus
          class="icon-button -mr-2"
          aria-label="코스 선택 닫기"
          @click="emit('close')"
        >
          <AppIcon name="close" />
        </button>
      </header>
      <div
        ref="panel"
        tabindex="-1"
        class="overflow-y-auto overscroll-contain px-5 pb-4 focus:outline-none"
      >
        <FeedCourseTripList v-if="!trip" @select="trip = $event" />
        <template v-else-if="loadError">
          <p role="alert" class="text-sm text-danger">{{ loadError }}</p>
          <button
            type="button"
            class="min-h-11 text-sm font-bold text-brand"
            @click="trip = { ...trip }"
          >
            다시 시도
          </button>
        </template>
        <p v-else-if="!plan" role="status" class="text-sm text-muted">
          공동 일정을 불러오는 중이에요.
        </p>
        <p v-else-if="!days.length" role="status" class="text-sm text-muted">
          공동 일정에 배치된 장소가 없어요. 다른 여행방을 선택해 주세요.
        </p>
        <template v-else>
          <p v-if="changed" role="status" class="mb-2 text-sm font-semibold text-brand">
            최신 일정에서 공유할 장소를 다시 선택해 주세요.
          </p>
          <p class="text-sm leading-relaxed text-muted">
            선택한 일차와 장소만 방문 순서대로 공개돼요. 여행방 이름, 날짜, 동행 정보는 공개되지
            않아요.
          </p>
          <label class="mt-3 flex min-h-11 items-center gap-3 text-sm font-bold">
            <input
              type="checkbox"
              class="size-5 accent-brand"
              v-bind="selectionState(places)"
              @change="togglePlaces(places, $event.target.checked)"
            />
            전체 선택
          </label>
          <fieldset v-for="day in days" :key="day.dayNumber" class="mt-3 min-w-0">
            <legend class="w-full">
              <label
                class="flex min-h-11 items-center gap-3 rounded-control bg-canvas px-3 text-sm font-bold"
              >
                <input
                  type="checkbox"
                  class="size-5 accent-brand"
                  v-bind="selectionState(day.places)"
                  @change="togglePlaces(day.places, $event.target.checked)"
                />
                DAY {{ day.dayNumber }}
                <span class="ml-auto text-caption font-medium text-muted"
                  >{{ day.places.length }}곳</span
                >
              </label>
            </legend>
            <label
              v-for="place in day.places"
              :key="place.placeId"
              class="flex min-h-11 items-center gap-3 py-1 pl-7 text-sm text-muted has-checked:font-semibold has-checked:text-ink"
            >
              <input
                v-model="selectedIds"
                type="checkbox"
                class="size-4 shrink-0 accent-brand"
                :value="place.placeId"
              />
              <span class="[overflow-wrap:anywhere]">{{ place.name }}</span>
            </label>
          </fieldset>
        </template>
      </div>
      <footer v-if="days.length" class="shrink-0 border-t border-border p-4">
        <button
          type="button"
          :disabled="!selectedDays.length && !sameTrip"
          class="min-h-12 w-full rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover disabled:bg-canvas disabled:text-muted"
          @click="apply"
        >
          <template v-if="selectedDays.length"
            >{{ selectedDays.length }}일 {{ selectedIds.size }}곳 첨부하기</template
          >
          <template v-else>{{ sameTrip ? '첨부 해제' : '공유할 장소를 선택해 주세요' }}</template>
        </button>
      </footer>
    </div>
  </dialog>
</template>
