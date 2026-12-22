<script setup>
import AppIcon from '@/components/common/AppIcon.vue'
import TripLeaveAction from '@/components/trip/TripLeaveAction.vue'
import { formatTripDate, getTripDays, getTripTiming } from '@/utils/trip'

defineProps({
  trip: { type: Object, required: true },
})
const emit = defineEmits(['left'])
</script>

<template>
  <article
    class="flex h-full flex-col rounded-card border border-border bg-surface p-5 hover:border-brand sm:p-6"
  >
    <RouterLink
      :to="{ name: 'trip-detail', params: { tripId: trip.tripId } }"
      :aria-label="`${trip.title} 여행방 상세 보기`"
      class="group block flex-1 rounded-control"
    >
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
      <h3 class="mt-5 flex items-start justify-between gap-3 text-heading font-bold">
        <span class="min-w-0">{{ trip.title }}</span>
        <AppIcon name="arrow" class="mt-1 size-5 shrink-0 text-muted group-hover:text-brand" />
      </h3>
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
        <p
          class="mt-2 line-clamp-2 text-body"
          :class="trip.lastMessage ? 'text-ink' : 'text-muted'"
        >
          {{ trip.lastMessage?.preview || '아직 나눈 이야기가 없어요.' }}
        </p>
      </div>
    </RouterLink>
    <div class="mt-5 grid grid-cols-2 gap-2 border-t border-border pt-4">
      <RouterLink
        :to="{ name: 'trip-plan', params: { tripId: trip.tripId } }"
        :aria-label="`${trip.title} 공동 일정 보기`"
        class="flex min-h-12 items-center justify-center gap-2 rounded-control bg-brand-soft px-2 py-3 text-sm font-bold text-brand hover:bg-brand hover:text-white"
      >
        <AppIcon name="calendar" class="size-5 shrink-0" />
        공동 일정
      </RouterLink>
      <RouterLink
        :to="{ name: 'chat-room', params: { tripId: trip.tripId } }"
        :aria-label="`${trip.title} 채팅방으로 이동`"
        class="flex min-h-12 items-center justify-center gap-2 rounded-control bg-brand-soft px-2 py-3 text-sm font-bold text-brand hover:bg-brand hover:text-white"
      >
        <AppIcon name="chat" class="size-5 shrink-0" />
        여행 채팅
      </RouterLink>
      <TripLeaveAction
        :trip="trip"
        context="list"
        class="col-span-2 justify-self-end"
        @left="emit('left', $event)"
      />
    </div>
  </article>
</template>
