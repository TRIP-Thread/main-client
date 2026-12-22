<script setup>
import { computed, ref } from 'vue'
import { formatTripDate } from '@/utils/trip'

const props = defineProps({
  place: { type: Object, required: true },
  days: { type: Array, required: true },
  canMoveUp: { type: Boolean, default: false },
  canMoveDown: { type: Boolean, default: false },
})
const emit = defineEmits(['move', 'remove', 'reorder'])

const destination = ref('')
const otherDays = computed(() =>
  props.days.filter((day) => day.dayNumber !== props.place.dayNumber)
)

function move() {
  if (destination.value === '') return
  emit('move', Number(destination.value))
  destination.value = ''
}
</script>

<template>
  <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
    <form v-if="otherDays.length" class="flex flex-wrap gap-2" @submit.prevent="move">
      <select
        v-model="destination"
        :aria-label="`${place.name} 이동할 날짜`"
        class="min-h-11 max-w-full rounded-control border border-border bg-surface px-2 text-sm disabled:opacity-60"
      >
        <option value="" disabled>이동할 날짜</option>
        <option v-for="day in otherDays" :key="day.dayNumber" :value="day.dayNumber">
          DAY {{ day.dayNumber }} · {{ formatTripDate(day.date) }}
        </option>
      </select>
      <button
        type="submit"
        :disabled="destination === ''"
        class="min-h-11 px-2 text-sm font-semibold text-brand hover:underline disabled:opacity-50"
      >
        이동
      </button>
    </form>
    <div v-if="place.dayNumber !== null" class="flex gap-1">
      <button
        type="button"
        :aria-label="`${place.name} 순서 위로`"
        :disabled="!canMoveUp"
        class="min-h-11 rounded-control px-2 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-50"
        @click="emit('reorder', -1)"
      >
        위로
      </button>
      <button
        type="button"
        :aria-label="`${place.name} 순서 아래로`"
        :disabled="!canMoveDown"
        class="min-h-11 rounded-control px-2 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-50"
        @click="emit('reorder', 1)"
      >
        아래로
      </button>
    </div>
    <button
      type="button"
      :aria-label="`${place.name} ${place.dayNumber === null ? '후보지에서 제거' : '후보지로 이동'}`"
      class="min-h-11 rounded-control px-2 text-sm font-semibold hover:underline"
      :class="place.dayNumber === null ? 'text-danger' : 'text-brand'"
      @click="emit('remove')"
    >
      {{ place.dayNumber === null ? '제거' : '후보지로 이동' }}
    </button>
  </div>
</template>
