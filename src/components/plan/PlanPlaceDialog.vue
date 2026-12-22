<script setup>
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue'
import { addPlanPlace, fetchPlan, removePlanPlace } from '@/api/plan'
import { fetchTrips, isTripMockEnabled } from '@/api/trip'
import AppIcon from '@/components/common/AppIcon.vue'
import { createPlanController } from '@/composables/planController'
import { getPlaceRegistrationLabel, indexPlanPlaces, unregisteredPlace } from '@/utils/plan-place'
import { formatTripDate, getTripErrorMessage } from '@/utils/trip'

const props = defineProps({
  placeId: { type: [String, Number], required: true },
  placeName: { type: String, required: true },
  fixedTripId: { type: [String, Number], default: null },
  operation: {
    type: String,
    default: 'add',
    validator: (value) => ['add', 'remove'].includes(value),
  },
})
const emit = defineEmits(['close', 'snapshot', 'completed'])

const dialog = ref(null)
const titleId = useId()
const selectedTrip = shallowRef(null)
const trips = shallowRef([])
const isLoadingTrips = ref(false)
const tripsError = ref('')
const hasNext = ref(false)
const destination = ref('')
const isSubmitting = ref(false)
const savedMessage = ref('')
const request = new AbortController()
let nextPage = 0

const controller = createPlanController(fetchPlan)
const { plan, canEdit, canRetry, isLoading, isSaving, loadError, changeError, hasConflict } =
  controller
const registration = computed(() => {
  if (!plan.value) return null
  return indexPlanPlaces(plan.value).get(String(props.placeId)) ?? unregisteredPlace
})
const isAdding = computed(() => props.operation === 'add')
const isRegistered = computed(() => registration.value?.status !== 'UNREGISTERED')
const title = computed(() => (isAdding.value ? '공동 일정에 장소 담기' : '공동 일정에서 장소 제거'))
const canSubmit = computed(
  () =>
    canEdit.value &&
    (isAdding.value ? !isRegistered.value && destination.value !== '' : isRegistered.value)
)

watch(plan, (snapshot) => {
  destination.value = ''
  if (snapshot) emit('snapshot', snapshot)
})

async function loadTrips() {
  if (request.signal.aborted || isLoadingTrips.value) return
  isLoadingTrips.value = true
  tripsError.value = ''
  try {
    const page = await fetchTrips({
      page: nextPage,
      placeId: props.placeId,
      signal: request.signal,
    })
    if (request.signal.aborted) return
    const items = new Map(trips.value.map((trip) => [String(trip.tripId), trip]))
    for (const trip of page.items) items.set(String(trip.tripId), trip)
    trips.value = [...items.values()]
    nextPage = page.page + 1
    hasNext.value = page.hasNext
  } catch (error) {
    if (!request.signal.aborted)
      tripsError.value = getTripErrorMessage(error, '여행방을 불러오지 못했어요.')
  } finally {
    if (!request.signal.aborted) isLoadingTrips.value = false
  }
}

function chooseTrip(trip) {
  if (trip.selectedPlaceRegistration?.status !== 'UNREGISTERED') return
  selectedTrip.value = trip
  controller.open(trip.tripId)
}

function backToTrips() {
  controller.close()
  selectedTrip.value = null
  savedMessage.value = ''
  trips.value = []
  hasNext.value = false
  nextPage = 0
  loadTrips()
}

function close() {
  if (!isSubmitting.value) emit('close')
}

async function submit() {
  if (!canSubmit.value || isSubmitting.value) return
  const dayNumber = destination.value === 'candidate' ? null : Number(destination.value)
  const message = isAdding.value
    ? '공동 일정에 장소를 담았어요.'
    : registration.value.status === 'DAY'
      ? '장소를 후보지로 이동했어요.'
      : '후보지에서 장소를 제거했어요.'
  isSubmitting.value = true
  let saved
  try {
    saved = await controller.change(
      isAdding.value ? addPlanPlace : removePlanPlace,
      isAdding.value ? { placeId: props.placeId, dayNumber } : { placeId: props.placeId }
    )
  } finally {
    isSubmitting.value = false
  }
  if (!saved) return
  if (loadError.value) {
    savedMessage.value = message
    return
  }
  emit('completed', message)
  emit('close')
}

async function reloadPlan() {
  await controller.reload()
  if (savedMessage.value && canEdit.value) {
    emit('completed', savedMessage.value)
    emit('close')
  }
}

onMounted(() => {
  dialog.value.showModal()
  if (isTripMockEnabled) return
  if (props.fixedTripId !== null) controller.open(props.fixedTripId)
  else loadTrips()
})
onBeforeUnmount(() => {
  request.abort()
  controller.close()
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
        <h2 :id="titleId" class="text-heading font-bold">{{ title }}</h2>
        <p class="mt-1 text-sm text-muted [overflow-wrap:anywhere]">{{ placeName }}</p>
      </div>
      <button
        type="button"
        autofocus
        aria-label="일정 창 닫기"
        :disabled="isSubmitting"
        class="icon-button"
        @click="close"
      >
        <AppIcon name="close" />
      </button>
    </div>

    <p v-if="isTripMockEnabled" class="mt-4 text-sm text-muted">
      일정 편집은 실제 서버에 연결한 상태에서 사용할 수 있어요.
    </p>

    <template v-else-if="fixedTripId === null && !selectedTrip">
      <h3 class="mt-5 text-sm font-bold">여행방 선택</h3>
      <ul v-if="trips.length" class="mt-2 space-y-2">
        <li v-for="trip in trips" :key="trip.tripId">
          <button
            type="button"
            :disabled="trip.selectedPlaceRegistration?.status !== 'UNREGISTERED'"
            class="flex min-h-12 w-full flex-wrap items-center justify-between gap-2 rounded-control border border-border px-3 py-2 text-left enabled:hover:bg-brand-soft"
            @click="chooseTrip(trip)"
          >
            <span class="min-w-0 font-semibold [overflow-wrap:anywhere]">{{ trip.title }}</span>
            <span class="text-caption text-muted">{{
              getPlaceRegistrationLabel(trip.selectedPlaceRegistration)
            }}</span>
          </button>
        </li>
      </ul>
      <p v-if="isLoadingTrips" role="status" class="mt-3 text-sm text-muted">
        여행방을 불러오는 중이에요.
      </p>
      <template v-else-if="tripsError">
        <p role="alert" class="mt-3 text-sm text-danger">{{ tripsError }}</p>
        <button
          type="button"
          class="mt-2 min-h-11 px-2 text-sm font-bold text-brand"
          @click="loadTrips"
        >
          다시 시도
        </button>
      </template>
      <template v-else-if="!trips.length">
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
        v-else-if="hasNext"
        type="button"
        class="mt-2 min-h-11 px-2 text-sm font-bold text-brand"
        @click="loadTrips"
      >
        여행방 더 불러오기
      </button>
    </template>

    <template v-else>
      <div class="mt-4 flex flex-wrap items-center justify-between gap-2">
        <p class="text-sm font-semibold text-brand">
          {{ selectedTrip?.title || '현재 채팅방 일정' }}
        </p>
        <button
          v-if="selectedTrip"
          type="button"
          :disabled="isSubmitting"
          class="min-h-11 text-sm font-bold text-brand hover:underline disabled:opacity-50"
          @click="backToTrips"
        >
          다른 여행방 선택
        </button>
      </div>

      <p v-if="isLoading || isSaving" role="status" class="mt-3 text-sm text-muted">
        {{ isSaving ? '변경을 저장하는 중이에요.' : '공동 일정을 불러오는 중이에요.' }}
      </p>
      <div v-else-if="loadError || hasConflict" class="mt-3">
        <p role="alert" class="text-sm text-danger">
          {{
            savedMessage
              ? '변경을 저장했어요. 최신 일정을 다시 불러와 주세요.'
              : loadError || '다른 멤버가 일정을 먼저 수정했어요. 최신 일정을 확인해 주세요.'
          }}
        </p>
        <button
          v-if="loadError ? canRetry : hasConflict"
          type="button"
          class="mt-2 min-h-11 rounded-control bg-brand-soft px-3 text-sm font-bold text-brand"
          @click="reloadPlan"
        >
          최신 일정 다시 불러오기
        </button>
      </div>
      <template v-else-if="registration">
        <p v-if="changeError" role="alert" class="mt-3 text-sm text-danger">{{ changeError }}</p>
        <p
          v-if="isAdding && isRegistered"
          role="status"
          class="mt-3 rounded-control bg-brand-soft p-3 text-sm text-brand"
        >
          이미 등록된 장소예요. {{ getPlaceRegistrationLabel(registration) }}에 있어요.
        </p>
        <p v-else-if="!isAdding && !isRegistered" role="status" class="mt-3 text-sm text-muted">
          이 일정에는 현재 등록되어 있지 않아요.
        </p>
        <form v-else class="mt-4 space-y-4" @submit.prevent="submit">
          <label v-if="isAdding" class="block text-sm font-semibold">
            담을 위치
            <select
              v-model="destination"
              required
              class="mt-1 block min-h-11 w-full rounded-control border border-border bg-surface px-3"
            >
              <option value="" disabled>후보지 또는 날짜 선택</option>
              <option value="candidate">후보지</option>
              <option v-for="day in plan.days" :key="day.dayNumber" :value="day.dayNumber">
                DAY {{ day.dayNumber }} · {{ formatTripDate(day.date) }}
              </option>
            </select>
          </label>
          <p v-else class="text-sm text-muted">
            {{
              registration.status === 'DAY'
                ? `DAY ${registration.dayNumber}에서 제거하면 후보지로 이동해요.`
                : '후보지에서 제거하면 공동 일정에서 등록이 해제돼요.'
            }}
          </p>
          <button
            type="submit"
            :disabled="!canSubmit"
            class="min-h-11 w-full rounded-control bg-brand px-4 text-sm font-bold text-white hover:bg-brand-hover disabled:opacity-50"
          >
            {{ isAdding ? '일정에 담기' : '일정에서 제거' }}
          </button>
        </form>
      </template>
    </template>
  </dialog>
</template>
