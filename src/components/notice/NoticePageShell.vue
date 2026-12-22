<script setup>
import AppIcon from '@/components/common/AppIcon.vue'
import MainLayout from '@/layouts/MainLayout.vue'
import { useAuthStore } from '@/stores/auth'

defineProps({
  title: { type: String, required: true },
  showBack: { type: Boolean, default: false },
  backTo: { type: [String, Object], default: '/my' },
  showBottomNav: { type: Boolean, default: true },
})

const auth = useAuthStore()
</script>

<template>
  <MainLayout
    v-if="auth.isAuthenticated"
    :title="title"
    active-nav="user"
    :show-back="showBack"
    :back-to="backTo"
    :show-bottom-nav="showBottomNav"
  >
    <template v-if="$slots['header-actions']" #header-actions>
      <slot name="header-actions" />
    </template>
    <slot />
  </MainLayout>

  <div v-else class="public-notice-shell flex min-h-dvh flex-col bg-surface">
    <a
      href="#main-content"
      class="skip-link fixed z-50 rounded-control bg-brand px-4 py-3 font-bold text-white"
    >
      본문으로 건너뛰기
    </a>
    <header class="public-header sticky top-0 z-30 shrink-0 border-b border-border bg-surface">
      <div
        class="mx-auto flex min-h-16 w-full max-w-3xl items-center justify-between gap-3 px-4 sm:px-6"
      >
        <RouterLink
          to="/login"
          class="-ml-2 inline-flex min-h-11 items-center gap-1.5 rounded-control px-2.5 text-sm font-bold text-brand hover:bg-brand-soft"
        >
          <AppIcon name="back" class="size-5" />
          <span>로그인으로 돌아가기</span>
        </RouterLink>
        <RouterLink
          to="/login"
          class="inline-flex min-h-11 items-center gap-2 rounded-control px-2 text-sm font-extrabold tracking-tight text-brand hover:bg-brand-soft"
          aria-label="TRIP THREAD 로그인 화면으로 이동"
        >
          <span class="grid size-7 place-items-center rounded-lg bg-brand text-white">
            <AppIcon name="trip" class="size-4" />
          </span>
          <span class="hidden sm:inline">TRIP THREAD</span>
        </RouterLink>
      </div>
    </header>
    <main id="main-content" tabindex="-1" class="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <slot />
    </main>
  </div>
</template>

<style scoped>
.public-notice-shell {
  padding-left: var(--app-safe-area-left);
  padding-right: var(--app-safe-area-right);
  padding-bottom: env(safe-area-inset-bottom, 0px);
}

.public-header {
  padding-top: env(safe-area-inset-top, 0px);
}

.skip-link {
  top: calc(0.75rem + env(safe-area-inset-top, 0px));
  left: calc(1rem + var(--app-safe-area-left));
  transform: translateY(calc(-100% - 0.75rem - env(safe-area-inset-top, 0px)));
}

.skip-link:focus {
  transform: translateY(0);
}
</style>
