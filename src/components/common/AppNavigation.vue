<script setup>
import { RouterLink } from 'vue-router'
import { useFeedTab } from '@/composables/useFeedTab'
import AppIcon from './AppIcon.vue'
import { useChatNotificationsStore } from '@/stores/chatNotifications'
const onFeedClick = useFeedTab()
const notifications = useChatNotificationsStore()

defineProps({
  activeNav: { type: String, default: '' },
  variant: {
    type: String,
    default: 'bottom',
    validator: (value) => ['bottom', 'sidebar'].includes(value),
  },
})

const items = [
  { key: 'feed', label: '피드', to: '/' },
  { key: 'place', label: '탐색', to: '/places' },
  { key: 'trip', label: '내 여행', to: '/trips' },
  { key: 'chat', label: '채팅', to: '/chats' },
  { key: 'user', label: '마이', to: '/my' },
]
</script>

<template>
  <nav
    aria-label="주 메뉴"
    :class="variant === 'bottom' ? 'bottom-navigation' : 'flex flex-col gap-2'"
  >
    <RouterLink
      v-for="item in items"
      :key="item.key"
      :to="item.to"
      @click.capture="item.key === 'feed' && onFeedClick($event)"
      :aria-current="activeNav === item.key ? 'page' : undefined"
      class="flex min-h-14 min-w-0 items-center rounded-control transition-colors hover:bg-brand-soft hover:text-brand"
      :class="[
        variant === 'bottom'
          ? 'flex-col justify-center gap-1 px-1 py-2 text-[0.6875rem]'
          : 'justify-start gap-3 px-4 py-3 text-base',
        activeNav === item.key ? 'font-bold text-brand lg:bg-brand-soft' : 'font-medium text-muted',
      ]"
    >
      <span
        class="relative inline-flex shrink-0"
        :class="{
          'mr-3': variant === 'sidebar' && item.key === 'chat' && notifications.unreadTotal > 0,
        }"
      >
        <AppIcon :name="item.key" />
        <span
          v-if="item.key === 'chat' && notifications.unreadTotal > 0"
          class="absolute -top-2 -right-4 min-w-5 rounded-full bg-danger px-1 text-center text-[0.625rem] leading-5 font-bold text-white"
          aria-hidden="true"
          >{{ notifications.badge }}</span
        >
      </span>
      <span>{{ item.label }}</span>
      <span v-if="item.key === 'chat' && notifications.unreadTotal > 0" class="sr-only"
        >읽지 않은 메시지 {{ notifications.unreadTotal }}개</span
      >
    </RouterLink>
  </nav>
</template>

<style scoped>
.bottom-navigation {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  min-height: var(--app-bottom-nav-height);
  padding: 0.25rem max(0.25rem, env(safe-area-inset-right, 0px))
    max(0.75rem, env(safe-area-inset-bottom, 0px)) max(0.25rem, env(safe-area-inset-left, 0px));
}
</style>
