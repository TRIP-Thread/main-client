<script setup>
import AppIcon from '@/components/common/AppIcon.vue'
import { formatTripDate, getTripDays, getTripTiming } from '@/utils/trip'

defineProps({
  trip: { type: Object, required: true },
})
</script>

<template>
  <article class="h-full rounded-card border border-border bg-surface p-5 sm:p-6">
    <div class="flex items-start justify-between gap-3">
      <span
        class="inline-flex size-12 items-center justify-center rounded-control bg-brand-soft text-brand"
      >
        <AppIcon name="trip" />
      </span>
      <span class="rounded-lg bg-canvas px-3 py-1.5 text-caption font-semibold text-brand">
        {{ getTripTiming(trip.startDate, trip.endDate) }}
      </span>
    </div>
    <h3 class="mt-5 text-heading font-bold">{{ trip.title }}</h3>
    <p class="mt-2 text-sm text-muted">
      <time :datetime="trip.startDate">{{ formatTripDate(trip.startDate) }}</time>
      <span aria-hidden="true"> – </span><span class="sr-only">부터 </span>
      <time :datetime="trip.endDate">{{ formatTripDate(trip.endDate) }}</time>
    </p>
    <p class="mt-2 text-sm text-muted">
      {{ getTripDays(trip.startDate, trip.endDate) }}일 · {{ trip.memberCount }}명 참여
    </p>
    <div class="mt-5 border-t border-border pt-4">
      <div class="flex items-center gap-2 text-caption font-semibold text-muted">
        <AppIcon name="chat" class="size-4" />
        최근 이야기
        <span
          v-if="trip.unreadCount > 0"
          class="ml-auto shrink-0 rounded-full bg-brand-soft px-2 py-1 text-brand"
        >
          읽지 않음 {{ trip.unreadCount > 99 ? '99+' : trip.unreadCount }}
        </span>
      </div>
      <p class="mt-2 line-clamp-2 text-body" :class="trip.lastMessage ? 'text-ink' : 'text-muted'">
        {{ trip.lastMessage?.preview || '아직 나눈 이야기가 없어요.' }}
      </p>
    </div>
  </article>
</template>
