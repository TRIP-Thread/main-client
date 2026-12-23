<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { addPlanPlace, fetchPlan, movePlanPlace, removePlanPlace, reorderPlanDay } from '@/api/plan'
import { updateTripPeriod } from '@/api/trip'
import AppIcon from '@/components/common/AppIcon.vue'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import DrivingRouteSummary from '@/components/plan/DrivingRouteSummary.vue'
import { useDrivingRoute } from '@/composables/useDrivingRoute'
import DayRouteMap from '@/components/common/DayRouteMap.vue'
import PlaceSearchPicker from '@/components/place/PlaceSearchPicker.vue'
import PlanPlaceActions from '@/components/plan/PlanPlaceActions.vue'
import PlanPlaceList from '@/components/plan/PlanPlaceList.vue'
import { createPlanController } from '@/composables/planController'
import { reorderPlanPlaceIds } from '@/utils/plan-place'
import { formatTripDate, getTripDays } from '@/utils/trip'

const props = defineProps({
  tripId: { type: String, required: true },
})

const controller = createPlanController(fetchPlan)
const {
  plan,
  isLoading,
  isSaving,
  loadError,
  changeError,
  hasConflict,
  canRetry,
  canEdit,
  statusMessage,
} = controller

const { routes, retryRoute } = useDrivingRoute(
  plan,
  canEdit,
  () => {
    hasConflict.value = true
  },
  controller.denyAccess
)

const pickerOpen = ref(false)
const addToDay = ref(null)
const placeToRemove = ref(null)
const conflictOpen = ref(false)
const editingPeriod = ref(false)
const startDate = ref('')
const endDate = ref('')
const periodError = ref('')
const proposedDays = computed(() => getTripDays(startDate.value, endDate.value))
const periodChanged = computed(
  () => startDate.value !== plan.value?.startDate || endDate.value !== plan.value?.endDate
)

function openPicker(dayNumber) {
  addToDay.value = dayNumber
  changeError.value = ''
  pickerOpen.value = true
}

function addPlace({ placeId, name }) {
  if (!canEdit.value) return
  const alreadyRegistered =
    plan.value.candidates.some((place) => place.placeId === placeId) ||
    plan.value.days.some((day) => day.places.some((place) => place.placeId === placeId))
  if (alreadyRegistered) {
    changeError.value = `이미 공동 일정에 등록된 장소예요. (${name})`
    statusMessage.value = ''
    return
  }
  return controller.change(
    addPlanPlace,
    { placeId, dayNumber: addToDay.value },
    '장소를 추가했어요.'
  )
}

function movePlace(placeId, dayNumber) {
  return controller.change(
    movePlanPlace,
    { placeId, dayNumber },
    `장소를 DAY ${dayNumber}(으)로 이동했어요.`
  )
}

function requestRemoval(place) {
  if (place.dayNumber === null) {
    placeToRemove.value = place
    return
  }
  return controller.change(
    removePlanPlace,
    { placeId: place.placeId },
    '장소를 후보지로 이동했어요.'
  )
}

function removeCandidate() {
  const { placeId } = placeToRemove.value
  placeToRemove.value = null
  return controller.change(removePlanPlace, { placeId }, '후보지에서 장소를 제거했어요.')
}

function reorder(day, index, offset) {
  if (!canEdit.value) return
  const placeIds = reorderPlanPlaceIds(day.places, index, offset)
  if (!placeIds) return
  return controller.change(
    reorderPlanDay,
    { dayNumber: day.dayNumber, placeIds },
    '방문 순서를 변경했어요.'
  )
}

function startPeriodEdit() {
  startDate.value = plan.value.startDate
  endDate.value = plan.value.endDate
  periodError.value = ''
  editingPeriod.value = true
}

async function savePeriod() {
  if (!proposedDays.value) {
    periodError.value = '종료일은 시작일과 같거나 이후여야 해요.'
    return
  }
  if (!periodChanged.value) return
  const saved = await controller.change(
    updateTripPeriod,
    { startDate: startDate.value, endDate: endDate.value },
    '여행 기간을 변경했어요.'
  )
  if (saved) editingPeriod.value = false
}

function reloadPlan() {
  conflictOpen.value = false
  editingPeriod.value = false
  return controller.reload('최신 공동 일정을 불러왔어요.')
}

watch(hasConflict, (conflict) => {
  if (conflict) conflictOpen.value = true
})
watch(
  () => props.tripId,
  (tripId) => {
    pickerOpen.value = false
    placeToRemove.value = null
    conflictOpen.value = false
    editingPeriod.value = false
    controller.open(tripId)
  },
  { immediate: true }
)
onBeforeUnmount(controller.close)
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-5">
    <p
      v-if="isLoading || isSaving"
      role="status"
      class="rounded-card bg-canvas p-3 text-sm text-muted"
    >
      {{ isSaving ? '변경 내용을 저장하는 중이에요.' : '공동 일정을 불러오는 중이에요.' }}
    </p>
    <p v-else-if="statusMessage" role="status" class="text-sm font-semibold text-brand">
      {{ statusMessage }}
    </p>
    <div
      v-if="loadError || (hasConflict && !conflictOpen)"
      class="rounded-card border border-border p-4"
    >
      <p role="alert" class="text-danger">
        {{ loadError || '다른 멤버가 일정을 먼저 수정했어요.' }}
      </p>
      <button
        v-if="canRetry || hasConflict"
        type="button"
        :disabled="isLoading"
        class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 font-semibold text-brand disabled:opacity-60"
        @click="reloadPlan"
      >
        최신 일정 다시 불러오기
      </button>
    </div>
    <p v-if="changeError" role="alert" class="rounded-card bg-canvas p-4 text-danger">
      {{ changeError }}
    </p>

    <template v-if="plan">
      <section class="border-b border-border pb-4" aria-labelledby="plan-period">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="plan-period" class="text-base font-semibold">여행 기간</h2>
            <p class="mt-1 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
              <time :datetime="plan.startDate">{{ formatTripDate(plan.startDate) }}</time>
              <span aria-hidden="true"> – </span><span class="sr-only">부터 </span>
              <time :datetime="plan.endDate">{{ formatTripDate(plan.endDate) }}</time>
              <span> · {{ plan.totalDays }}일</span>
            </p>
          </div>
          <div class="flex flex-wrap gap-2">
            <button
              v-if="!editingPeriod"
              type="button"
              :disabled="!canEdit"
              class="min-h-11 rounded-md px-2 text-sm font-semibold text-muted hover:text-brand disabled:opacity-60"
              @click="startPeriodEdit"
            >
              기간 변경
            </button>
            <RouterLink
              :to="{ name: 'trip-ai-list', params: { tripId } }"
              class="inline-flex min-h-11 items-center rounded-control bg-brand px-3 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              AI 추천 일정
            </RouterLink>
          </div>
        </div>
        <form
          v-if="editingPeriod"
          class="mt-3 border-t border-border pt-3"
          @submit.prevent="savePeriod"
          @input="periodError = ''"
        >
          <fieldset :disabled="!canEdit" class="space-y-3">
            <div class="grid gap-3 sm:grid-cols-2">
              <label class="block text-sm font-semibold">
                시작일
                <input
                  v-model="startDate"
                  type="date"
                  required
                  class="mt-1 block min-h-11 w-full min-w-0 rounded-control border border-border bg-surface px-3"
                />
              </label>
              <label class="block text-sm font-semibold">
                종료일
                <input
                  v-model="endDate"
                  type="date"
                  required
                  class="mt-1 block min-h-11 w-full min-w-0 rounded-control border border-border bg-surface px-3"
                />
              </label>
            </div>
            <p v-if="periodError" role="alert" class="text-sm text-danger">{{ periodError }}</p>
            <p v-else-if="proposedDays && proposedDays < plan.totalDays" class="text-sm text-ink">
              줄어드는 DAY의 장소는 후보지로 이동해요.
            </p>
            <div class="flex gap-2">
              <button
                type="button"
                class="min-h-11 rounded-control bg-surface px-4 text-sm font-semibold"
                @click="editingPeriod = false"
              >
                취소
              </button>
              <button
                type="submit"
                :disabled="!periodChanged"
                class="min-h-11 rounded-control bg-brand px-4 text-sm font-bold text-white disabled:opacity-60"
              >
                기간 저장
              </button>
            </div>
          </fieldset>
        </form>
      </section>

      <DayRouteMap :key="tripId" :days="plan.days" :routes="routes" />

      <section class="border-b border-border pb-4" aria-labelledby="plan-candidates">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 id="plan-candidates" class="text-lg font-bold">
            후보지
            <span class="ml-1 text-sm font-medium text-muted">{{ plan.candidates.length }}</span>
          </h2>
          <button
            type="button"
            :disabled="!canEdit"
            class="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60"
            @click="openPicker(null)"
          >
            <AppIcon name="plus" class="size-4" />장소 추가
          </button>
        </div>
        <fieldset :disabled="!canEdit" class="min-w-0">
          <PlanPlaceList :places="plan.candidates" class="mt-1">
            <template #default="{ place }">
              <PlanPlaceActions
                :place="place"
                :days="plan.days"
                @move="movePlace(place.placeId, $event)"
                @remove="requestRemoval(place)"
              />
            </template>
          </PlanPlaceList>
        </fieldset>
      </section>

      <section
        v-for="day in plan.days"
        :key="day.dayNumber"
        class="border-b border-border pb-4"
        :aria-labelledby="`plan-day-${day.dayNumber}`"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 :id="`plan-day-${day.dayNumber}`" class="flex flex-wrap items-baseline gap-2">
            <span class="text-lg font-bold">DAY {{ day.dayNumber }}</span>
            <time :datetime="day.date" class="text-sm text-muted">{{
              formatTripDate(day.date)
            }}</time>
          </h2>
          <button
            type="button"
            :disabled="!canEdit"
            :aria-label="`DAY ${day.dayNumber}에 장소 추가`"
            class="inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60"
            @click="openPicker(day.dayNumber)"
          >
            <AppIcon name="plus" class="size-4" />장소 추가
          </button>
        </div>
        <div
          v-if="routes[day.dayNumber]"
          class="flex flex-wrap items-center gap-x-2 text-sm text-muted"
        >
          <span v-if="routes[day.dayNumber].loading">자동차 경로 조회 중…</span>
          <template v-else-if="routes[day.dayNumber].failed">
            <span>자동차 경로를 불러오지 못했어요.</span>
            <button
              type="button"
              class="min-h-11 font-semibold text-brand"
              @click="retryRoute(day)"
            >
              다시 조회
            </button>
          </template>
          <span v-else-if="routes[day.dayNumber].hint">{{ routes[day.dayNumber].hint }}</span>
          <template v-else-if="day.places.length > 2">
            <span>하루 총 이동</span>
            <DrivingRouteSummary :route="routes[day.dayNumber].result" />
          </template>
        </div>
        <fieldset :disabled="!canEdit" class="min-w-0">
          <PlanPlaceList
            :places="day.places"
            :legs="routes[day.dayNumber]?.result?.legs"
            ordered
            :can-reorder="canEdit"
            class="mt-1"
            @reorder="(index, offset) => reorder(day, index, offset)"
          >
            <template #default="{ place, index }">
              <PlanPlaceActions
                :place="place"
                :days="plan.days"
                :index="index"
                :place-count="day.places.length"
                @move="movePlace(place.placeId, $event)"
                @remove="requestRemoval(place)"
                @reorder="reorder(day, index, $event)"
              />
            </template>
          </PlanPlaceList>
        </fieldset>
      </section>
    </template>

    <PlaceSearchPicker
      v-model:open="pickerOpen"
      :title="addToDay === null ? '후보지에 장소 추가' : `DAY ${addToDay}에 장소 추가`"
      @select="addPlace"
    />
    <ConfirmModal
      :open="Boolean(placeToRemove)"
      title="후보지에서 장소를 제거할까요?"
      :description="placeToRemove?.name"
      tone="danger"
      confirm-label="제거"
      @cancel="placeToRemove = null"
      @confirm="removeCandidate"
    />
    <ConfirmModal
      v-model:open="conflictOpen"
      title="다른 멤버가 일정을 먼저 수정했어요"
      description="최신 일정을 다시 불러온 뒤 변경할 내용을 선택해 주세요."
      confirm-label="다시 불러오기"
      cancel-label="나중에"
      @confirm="reloadPlan"
    />
  </div>
</template>
