<script setup>
import { computed } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import TripLeaveAction from '@/components/trip/TripLeaveAction.vue'
import { formatTripDate, getTripDays, getTripTiming } from '@/utils/trip'

const props = defineProps({
  trip: { type: Object, required: true },
})
const emit = defineEmits(['left'])
const timing = computed(() => getTripTiming(props.trip.startDate, props.trip.endDate))
const days = computed(() => getTripDays(props.trip.startDate, props.trip.endDate))
</script>

<template>
  <article class="min-w-0 py-4 sm:py-5">
    <RouterLink
      :to="{ name: 'trip-detail', params: { tripId: trip.tripId } }"
      :aria-label="`${trip.title} 여행방 상세 보기`"
      class="group flex min-h-12 items-start gap-3 rounded-md"
    >
      <div class="min-w-0 flex-1">
        <p
          v-if="timing"
          class="mb-1 text-xs font-semibold"
          :class="timing === '지난 여행' ? 'text-muted' : 'text-brand'"
        >
          {{ timing }}
        </p>
        <h3
          class="text-lg leading-snug font-bold text-ink [overflow-wrap:anywhere] group-hover:text-brand"
        >
          {{ trip.title }}
        </h3>
        <p class="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
          <time :datetime="trip.startDate">{{ formatTripDate(trip.startDate) }}</time>
          <span aria-hidden="true">–</span><span class="sr-only">부터</span>
          <time :datetime="trip.endDate">{{ formatTripDate(trip.endDate) }}</time>
          <span v-if="days">· {{ days }}일</span>
          <span>· {{ trip.memberCount }}명</span>
        </p>
      </div>
      <AppIcon name="chevron" class="mt-2 size-5 text-muted group-hover:text-brand" />
    </RouterLink>
    <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-0.5">
      <RouterLink
        :to="{ name: 'trip-plan', params: { tripId: trip.tripId } }"
        :aria-label="`${trip.title} 공동 일정 보기`"
        class="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm font-medium text-muted hover:text-brand"
      >
        <AppIcon name="calendar" class="size-4" />공동 일정
      </RouterLink>
      <RouterLink
        :to="{ name: 'chat-room', params: { tripId: trip.tripId } }"
        :aria-label="`${trip.title} 채팅방으로 이동`"
        class="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm font-semibold text-brand hover:underline"
      >
        <AppIcon name="chat" class="size-4" />여행 채팅
        <span
          v-if="trip.unreadCount > 0"
          class="rounded-full bg-brand px-1.5 py-0.5 text-xs leading-none font-bold text-white tabular-nums"
        >
          <span class="sr-only">읽지 않은 메시지 </span
          >{{ trip.unreadCount > 99 ? '99+' : trip.unreadCount }}
        </span>
      </RouterLink>
      <TripLeaveAction :trip="trip" context="list" class="ml-auto" @left="emit('left', $event)" />
    </div>
  </article>
</template>
