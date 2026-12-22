<script setup>
import AppIcon from '@/components/common/AppIcon.vue'
import TripMockNotice from '@/components/trip/TripMockNotice.vue'
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useChatNotificationsStore } from '@/stores/chatNotifications'

const notifications = useChatNotificationsStore()
const { isLoading, errorMessage } = storeToRefs(notifications)
const visibleCount = ref(20)
const trips = computed(() => notifications.trips.slice(0, visibleCount.value))
const hasNext = computed(() => visibleCount.value < notifications.trips.length)
function loadTrips() {
  if (errorMessage.value) notifications.retry()
  else visibleCount.value += 20
}
</script>

<template>
  <div>
    <TripMockNotice />

    <section aria-labelledby="chat-list-title">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <h2 id="chat-list-title" class="text-heading font-bold">참여 중인 채팅방</h2>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            :to="{ name: 'trip-invitations' }"
            class="inline-flex min-h-12 items-center rounded-control border border-border px-4 text-sm font-bold text-brand hover:bg-brand-soft"
          >
            초대 관리
          </RouterLink>
          <RouterLink
            :to="{ name: 'trip-create' }"
            class="inline-flex min-h-12 items-center justify-center gap-2 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          >
            <span class="text-xl" aria-hidden="true">+</span> 새 여행
          </RouterLink>
        </div>
      </div>

      <ul v-if="trips.length" class="mt-5 divide-y divide-border rounded-card border border-border">
        <li v-for="trip in trips" :key="trip.tripId">
          <RouterLink
            :to="{ name: 'chat-room', params: { tripId: trip.tripId } }"
            class="flex items-start gap-3 p-4 hover:bg-canvas focus-visible:outline-offset-[-2px] sm:gap-4 sm:p-5"
          >
            <span
              class="inline-flex size-11 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand"
            >
              <AppIcon name="chat" class="size-5" />
            </span>
            <div class="min-w-0 grow">
              <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <h3 class="min-w-0 text-base font-bold">{{ trip.title }}</h3>
                <span class="text-caption text-muted">{{ trip.memberCount }}명</span>
              </div>
              <p class="mt-1 line-clamp-2 text-body text-muted">
                {{ trip.lastMessage?.preview || '아직 나눈 이야기가 없어요.' }}
              </p>
            </div>
            <span
              v-if="trip.unreadCount > 0"
              class="shrink-0 rounded-full bg-brand px-2.5 py-1 text-caption font-bold text-white tabular-nums"
            >
              <span class="sr-only">읽지 않은 메시지 </span>{{ trip.unreadCount
              }}<span class="sr-only">건</span>
            </span>
          </RouterLink>
        </li>
      </ul>

      <p v-if="isLoading" role="status" class="mt-4 py-5 text-center text-sm text-muted">
        채팅 목록을 불러오는 중이에요.
      </p>
      <div v-else-if="errorMessage" class="mt-4 rounded-card border border-border p-5 text-center">
        <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
        <button
          type="button"
          class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          :disabled="isLoading"
          @click="loadTrips"
        >
          다시 시도
        </button>
      </div>
      <p
        v-else-if="!trips.length"
        class="mt-5 rounded-card bg-canvas px-6 py-12 text-center text-body text-muted"
      >
        아직 참여 중인 여행 채팅방이 없어요.
      </p>
      <div v-else-if="hasNext" class="mt-4 text-center">
        <button
          type="button"
          class="min-h-11 rounded-control border border-border px-4 text-sm font-bold text-brand hover:bg-brand-soft"
          :disabled="isLoading"
          @click="loadTrips"
        >
          채팅방 더 불러오기
        </button>
      </div>
    </section>
  </div>
</template>
