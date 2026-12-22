<script setup>
import { getPlaceCategoryLabel } from '@/utils/place'

defineProps({
  places: { type: Array, required: true },
  ordered: { type: Boolean, default: false },
})
</script>

<template>
  <component :is="ordered ? 'ol' : 'ul'" v-if="places.length" class="divide-y divide-border">
    <li v-for="(place, index) in places" :key="place.placeId" class="py-3">
      <div class="flex min-w-0 items-center gap-3">
        <span
          v-if="ordered"
          aria-hidden="true"
          class="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand"
        >
          {{ index + 1 }}
        </span>
        <div class="min-w-0">
          <RouterLink
            :to="{ name: 'place-detail', params: { placeId: place.placeId } }"
            class="block font-semibold [overflow-wrap:anywhere] hover:text-brand hover:underline"
          >
            {{ place.name }}
          </RouterLink>
          <p class="mt-0.5 text-caption text-muted">{{ getPlaceCategoryLabel(place.category) }}</p>
        </div>
      </div>
      <slot :place="place" :index="index" />
    </li>
  </component>
  <p v-else class="py-4 text-sm text-muted">등록된 장소가 없어요.</p>
</template>
