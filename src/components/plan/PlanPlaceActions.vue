<script setup>
import { computed, onBeforeUnmount, ref, useId } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { formatTripDate } from '@/utils/trip'

const props = defineProps({
  place: { type: Object, required: true },
  days: { type: Array, required: true },
  index: { type: Number, default: 0 },
  placeCount: { type: Number, default: 0 },
})
const emit = defineEmits(['move', 'remove', 'reorder'])

const dialog = ref(null)
const titleId = useId()
const destination = ref('')
const position = ref(0)
const otherDays = computed(() =>
  props.days.filter((day) => day.dayNumber !== props.place.dayNumber)
)

function open() {
  destination.value = ''
  position.value = props.index
  dialog.value.showModal()
}

function close() {
  dialog.value?.close()
}

function move() {
  if (destination.value === '') return
  const dayNumber = Number(destination.value)
  close()
  emit('move', dayNumber)
}

function reorder() {
  if (
    !Number.isInteger(position.value) ||
    position.value < 0 ||
    position.value >= props.placeCount ||
    position.value === props.index
  )
    return
  const offset = position.value - props.index
  close()
  emit('reorder', offset)
}

function remove() {
  close()
  emit('remove')
}

onBeforeUnmount(close)
</script>

<template>
  <div class="shrink-0">
    <button
      type="button"
      :aria-label="`${place.name} 더보기`"
      aria-haspopup="dialog"
      class="icon-button text-muted disabled:opacity-40"
      @click="open"
    >
      <AppIcon name="more" class="size-5" />
    </button>
    <dialog
      ref="dialog"
      :aria-labelledby="titleId"
      class="m-auto max-h-[85dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-card bg-surface p-5 text-ink shadow-xl backdrop:bg-ink/40"
      @cancel.prevent="close"
      @click.self="close"
    >
      <div class="flex items-start justify-between gap-2">
        <h3 :id="titleId" class="min-w-0 text-lg font-bold [overflow-wrap:anywhere]">
          {{ place.name }}
        </h3>
        <button
          type="button"
          autofocus
          aria-label="닫기"
          class="icon-button -mt-1 -mr-1"
          @click="close"
        >
          <AppIcon name="close" class="size-5" />
        </button>
      </div>
      <form v-if="otherDays.length" class="mt-3 border-b border-border pb-4" @submit.prevent="move">
        <label class="block text-sm font-semibold"
          >날짜 이동
          <select
            v-model.number="destination"
            class="mt-2 block min-h-11 w-full min-w-0 rounded-control border border-border bg-surface px-3 text-sm"
          >
            <option value="" disabled>이동할 날짜 선택</option>
            <option v-for="day in otherDays" :key="day.dayNumber" :value="day.dayNumber">
              DAY {{ day.dayNumber }} · {{ formatTripDate(day.date) }}
            </option>
          </select>
        </label>
        <button
          type="submit"
          :disabled="destination === ''"
          class="mt-2 min-h-11 w-full rounded-control bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50"
        >
          이동
        </button>
      </form>
      <form
        v-if="place.dayNumber !== null && placeCount > 1"
        class="mt-4 border-b border-border pb-4"
        @submit.prevent="reorder"
      >
        <label class="block text-sm font-semibold"
          >방문 순서
          <select
            v-model.number="position"
            class="mt-2 block min-h-11 w-full rounded-control border border-border bg-surface px-3 text-sm"
          >
            <option v-for="number in placeCount" :key="number" :value="number - 1">
              {{ number }}번째{{ number - 1 === index ? ' (현재)' : '' }}
            </option>
          </select>
        </label>
        <button
          type="submit"
          :disabled="position === index"
          class="mt-2 min-h-11 w-full rounded-control border border-border px-4 text-sm font-semibold text-brand disabled:opacity-50"
        >
          순서 변경
        </button>
      </form>
      <button
        type="button"
        class="mt-2 min-h-11 w-full rounded-md text-left text-sm font-semibold hover:bg-canvas"
        :class="place.dayNumber === null ? 'text-danger' : 'text-brand'"
        @click="remove"
      >
        {{ place.dayNumber === null ? '후보지에서 제거' : '후보지로 이동' }}
      </button>
    </dialog>
  </div>
</template>
