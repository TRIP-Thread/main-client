<script setup>
import ChatShareImage from './ChatShareImage.vue'
import { getPlaceCategoryLabel, getPlaceRegistrationLabel } from '@/utils/chat-share'

defineProps({ place: { type: Object, required: true } })
</script>

<template>
  <div class="flex min-w-0 items-start gap-3 rounded-control border border-border bg-surface p-3">
    <ChatShareImage :src="place.thumbnailUrl" class="size-16 shrink-0" />
    <div class="min-w-0 flex-1">
      <p class="text-caption text-muted">{{ getPlaceCategoryLabel(place.category) }}</p>
      <p class="mt-0.5 text-body font-semibold [overflow-wrap:anywhere]">{{ place.name }}</p>
      <span
        class="mt-2 inline-block rounded-lg bg-brand-soft px-2 py-1 text-caption font-semibold text-brand"
      >
        {{ getPlaceRegistrationLabel(place.registration) }}
      </span>
    </div>
  </div>
</template>
