<script setup>
import { ref, watch } from 'vue'
import DrivingRouteSummary from './DrivingRouteSummary.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import KakaoDirectionsLink from '@/components/place/KakaoDirectionsLink.vue'
import { resolveAssetUrl } from '@/utils/asset'
import { getPlaceCategoryLabel } from '@/utils/place'

const props = defineProps({
  places: { type: Array, required: true },
  legs: { type: Array, default: () => [] },
  ordered: { type: Boolean, default: false },
  canReorder: { type: Boolean, default: false },
})
const emit = defineEmits(['reorder'])
const list = ref(null)
const failedImages = ref(new Set())
const draggedId = ref(null)
const targetId = ref(null)
let pointerId = null

function imageKey(place) {
  return `${place.placeId}:${place.thumbnailUrl}`
}

function imageUrl(place) {
  return failedImages.value.has(imageKey(place)) ? '' : resolveAssetUrl(place.thumbnailUrl)
}

function dropTarget(event) {
  const row = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest('[data-plan-sort-row]')
  return row && list.value?.contains(row) ? row.dataset.planSortRow : null
}

function resetDrag() {
  draggedId.value = null
  targetId.value = null
  pointerId = null
}

function beginDrag(event, placeId) {
  if (
    !props.canReorder ||
    props.places.length < 2 ||
    !event.isPrimary ||
    event.button !== 0 ||
    pointerId !== null
  )
    return
  pointerId = event.pointerId
  draggedId.value = String(placeId)
  targetId.value = draggedId.value
  event.currentTarget.setPointerCapture(pointerId)
}

function updateDrag(event) {
  if (event.pointerId !== pointerId) return
  targetId.value = dropTarget(event)
}

function finishDrag(event) {
  if (event.pointerId !== pointerId) return
  const from = props.places.findIndex((place) => String(place.placeId) === draggedId.value)
  const target = dropTarget(event)
  const to = props.places.findIndex((place) => String(place.placeId) === target)
  resetDrag()
  if (props.canReorder && from >= 0 && to >= 0 && from !== to) emit('reorder', from, to - from)
}

function cancelDrag(event) {
  if (event.pointerId === pointerId) resetDrag()
}

function keyboardReorder(index, offset) {
  if (!props.canReorder || index + offset < 0 || index + offset >= props.places.length) return
  emit('reorder', index, offset)
}

watch(() => props.places, resetDrag)
watch(
  () => props.canReorder,
  (allowed) => {
    if (!allowed) resetDrag()
  }
)
</script>

<template>
  <component
    :is="ordered ? 'ol' : 'ul'"
    v-if="places.length"
    ref="list"
    :class="
      ordered
        ? 'relative before:absolute before:top-8 before:bottom-8 before:left-3 before:w-px before:bg-border'
        : 'divide-y divide-border'
    "
  >
    <li
      v-for="(place, index) in places"
      :key="place.placeId"
      :data-plan-sort-row="String(place.placeId)"
      class="relative min-w-0 items-center gap-x-2.5 gap-y-1 rounded-md py-2.5 sm:gap-x-3"
      :class="{
        'grid grid-cols-[auto_minmax(0,1fr)_auto]': ordered,
        flex: !ordered,
        'bg-brand-soft': targetId === String(place.placeId) && targetId !== draggedId,
        'opacity-60': draggedId === String(place.placeId),
      }"
    >
      <div
        v-if="ordered && index > 0 && legs[index - 1]"
        class="col-span-full -mt-1.5 mb-2.5 flex items-center gap-2.5 sm:gap-3"
      >
        <span class="z-10 grid size-6 shrink-0 place-items-center bg-surface text-brand">
          <AppIcon name="car" class="size-4" />
        </span>
        <KakaoDirectionsLink :place="place" :origin="places[index - 1]">
          <DrivingRouteSummary :route="legs[index - 1]" />
        </KakaoDirectionsLink>
      </div>
      <span
        v-if="ordered"
        aria-hidden="true"
        class="relative z-10 flex size-6 shrink-0 items-center justify-center rounded-full border border-brand/30 bg-surface text-xs font-semibold text-brand"
        >{{ index + 1 }}</span
      >
      <RouterLink
        :to="{ name: 'place-detail', params: { placeId: place.placeId } }"
        class="group flex min-w-0 flex-1 items-center gap-2.5 rounded-md sm:gap-3"
      >
        <span
          class="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-canvas text-muted sm:size-14"
        >
          <img
            v-if="imageUrl(place)"
            :src="imageUrl(place)"
            alt=""
            loading="lazy"
            class="size-full object-cover"
            @error="failedImages.add(imageKey(place))"
          />
          <AppIcon v-else name="pin" class="size-5" />
        </span>
        <span class="min-w-0 flex-1">
          <span
            class="block text-sm font-semibold text-ink [overflow-wrap:anywhere] group-hover:text-brand sm:text-base"
            >{{ place.name }}</span
          >
          <span class="mt-0.5 block text-xs text-muted">{{
            getPlaceCategoryLabel(place.category)
          }}</span>
        </span>
      </RouterLink>
      <div class="flex shrink-0 items-center gap-0.5">
        <slot :place="place" :index="index" />
        <button
          v-if="ordered && places.length > 1"
          type="button"
          :disabled="!canReorder"
          :aria-label="`${place.name} 방문 순서 변경 (드래그 또는 위아래 방향키)`"
          title="드래그 또는 방향키로 순서 변경"
          class="flex size-11 shrink-0 touch-none select-none items-center justify-center rounded-md text-muted hover:bg-canvas active:cursor-grabbing disabled:opacity-40 cursor-grab"
          @pointerdown="beginDrag($event, place.placeId)"
          @pointermove="updateDrag"
          @pointerup="finishDrag"
          @pointercancel="cancelDrag"
          @lostpointercapture="cancelDrag"
          @keydown.up.prevent="keyboardReorder(index, -1)"
          @keydown.down.prevent="keyboardReorder(index, 1)"
        >
          <span aria-hidden="true" class="grid grid-cols-2 gap-1">
            <span v-for="dot in 6" :key="dot" class="size-1 rounded-full bg-current"></span>
          </span>
        </button>
      </div>
    </li>
  </component>
  <p v-else class="py-3 text-sm text-muted">등록된 장소가 없어요.</p>
</template>
