<script setup>
import { RouterView } from 'vue-router'
import MainLayout from '@/layouts/MainLayout.vue'
import { useAuthStore } from '@/stores/auth'
import { useChatNotifications } from '@/composables/useChatNotifications'
useChatNotifications()
const auth = useAuthStore()
function canRender(route) {
  return (
    route.meta.public ||
    auth.isAuthenticated ||
    (import.meta.env.DEV &&
      !route.meta.requiresAdmin &&
      (import.meta.env.VITE_TRIP_MOCK === 'true' ||
        ['layout-preview', 'layout-detail-preview', 'health'].includes(route.name)))
  )
}
</script>

<template>
  <RouterView v-slot="{ Component, route }">
    <main v-if="!route.matched.length" class="grid min-h-dvh place-items-center bg-surface">
      <div role="status" class="w-72 text-center">
        <p class="text-heading font-bold">불러오는 중</p>
        <p class="mt-2 text-body text-muted">잠시만 기다려 주세요.</p>
        <div aria-hidden="true" class="mt-6 space-y-3 motion-safe:animate-pulse">
          <div class="h-4 rounded-control bg-border"></div>
          <div class="h-4 w-5/6 rounded-control bg-border"></div>
          <div class="h-4 w-2/3 rounded-control bg-border"></div>
        </div>
      </div>
    </main>
    <div v-else-if="route.meta.layout === 'bare'" :key="route.path" :class="route.meta.motion">
      <component :is="Component" />
    </div>
    <MainLayout
      v-else
      :title="route.meta.title || 'TRIP THREAD'"
      :active-nav="route.meta.activeNav || ''"
      :show-back="route.meta.showBack === true"
      :back-to="route.meta.backTo || '/'"
      :show-bottom-nav="route.meta.showBottomNav !== false"
      :brand="route.name === 'home'"
    >
      <div :key="route.path" :class="route.meta.motion">
        <component
          :is="Component"
          v-if="canRender(route)"
          :key="`${auth.sessionRevision}:${auth.user?.userId || ''}`"
        />
      </div>
    </MainLayout>
  </RouterView>
</template>
