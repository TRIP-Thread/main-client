<script setup>
import { computed } from 'vue'
import { isTripMockEnabled } from '@/api/trip'
import ChatShareImage from './ChatShareImage.vue'
import { getPlaceCategoryLabel } from '@/utils/chat-share'
import { getPlaceRegistrationLabel, unregisteredPlace } from '@/utils/plan-place'

const props = defineProps({
  place: { type: Object, required: true },
  tripId: { type: String, required: true },
  registrations: { type: Map, default: null },
  fromSharedPlaces: { type: Boolean, default: false },
})
const emit = defineEmits(['plan-action'])

const registration = computed(() =>
  props.registrations
    ? (props.registrations.get(String(props.place.placeId)) ?? unregisteredPlace)
    : props.place.registration
)
const operation = computed(() => {
  if (registration.value?.status === 'UNREGISTERED') return 'add'
  if (['CANDIDATE', 'DAY'].includes(registration.value?.status)) return 'remove'
  return null
})

function openPlanAction() {
  emit('plan-action', {
    placeId: props.place.placeId,
    placeName: props.place.name,
    operation: operation.value,
  })
}
</script>

<template>
  <div class="flex min-w-0 items-start gap-3 rounded-control border border-border bg-surface p-3">
    <ChatShareImage :src="place.thumbnailUrl" class="size-16 shrink-0" />
    <div class="min-w-0 flex-1">
      <p class="text-caption text-muted">{{ getPlaceCategoryLabel(place.category) }}</p>
      <RouterLink
        v-if="!isTripMockEnabled"
        :to="{
          name: 'place-detail',
          params: { placeId: place.placeId },
          query: { tripId, from: fromSharedPlaces ? 'shared-places' : 'chat' },
        }"
        class="mt-0.5 block text-body font-semibold [overflow-wrap:anywhere] hover:text-brand hover:underline"
      >
        {{ place.name }}
      </RouterLink>
      <p v-else class="mt-0.5 text-body font-semibold [overflow-wrap:anywhere]">{{ place.name }}</p>
      <span
        class="mt-2 inline-block rounded-lg bg-brand-soft px-2 py-1 text-caption font-semibold text-brand"
      >
        {{ getPlaceRegistrationLabel(registration) }}
      </span>
      <button
        v-if="operation && !isTripMockEnabled"
        type="button"
        class="block min-h-11 text-left text-sm font-bold text-brand hover:underline"
        :aria-label="`${place.name} ${operation === 'add' ? '일정에 추가' : '일정에서 제거'}`"
        @click="openPlanAction"
      >
        {{ operation === 'add' ? '일정에 추가' : '일정에서 제거' }}
      </button>
    </div>
  </div>
</template>
