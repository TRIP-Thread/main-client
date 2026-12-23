<script setup>
import { useRouter } from 'vue-router'
import { useFeedTab } from '@/composables/useFeedTab'
import { goBackTo } from '@/utils/navigation'
import AppHeader from '@/components/common/AppHeader.vue'
import AppNavigation from '@/components/common/AppNavigation.vue'

const props = defineProps({
  title: { type: String, required: true },
  activeNav: { type: String, default: '' },
  showBack: { type: Boolean, default: false },
  backTo: { type: [String, Object], default: '/' },
  showBottomNav: { type: Boolean, default: true },
  brand: { type: Boolean, default: false },
})

const router = useRouter()

const onFeedClick = useFeedTab()

function goBack() {
  goBackTo(router, props.backTo)
}
</script>

<template>
  <div class="min-h-dvh">
    <a
      href="#main-content"
      class="skip-link fixed z-50 rounded-control bg-brand px-4 py-3 font-bold text-white"
    >
      본문으로 건너뛰기
    </a>
    <div class="app-container layout-shell">
      <aside class="sidebar hidden border-r border-border bg-surface lg:block">
        <RouterLink
          to="/"
          @click.capture="onFeedClick"
          class="mb-10 block rounded-control px-2 text-xl font-extrabold tracking-tight text-brand"
          aria-label="TRIP THREAD 피드로 이동"
        >
          TRIP THREAD<span class="text-brand/40">.</span>
        </RouterLink>
        <AppNavigation variant="sidebar" :active-nav="activeNav" />
        <p class="mt-12 px-4 text-caption leading-relaxed text-muted">
          여행을 발견하고,<br />함께 계획하는 공간
        </p>
      </aside>
      <div class="layout-content min-w-0 bg-surface" :class="{ 'with-bottom-nav': showBottomNav }">
        <AppHeader :title="title" :show-back="showBack" :brand="brand" @back="goBack">
          <template v-if="$slots['header-actions']" #actions>
            <slot name="header-actions" />
          </template>
        </AppHeader>
        <main id="main-content" tabindex="-1" class="main-content px-4 py-8 sm:px-6 lg:px-8">
          <slot />
        </main>
      </div>
    </div>
    <div
      v-if="showBottomNav"
      class="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface lg:hidden"
    >
      <AppNavigation :active-nav="activeNav" />
    </div>
  </div>
</template>

<style scoped>
.skip-link {
  top: calc(0.75rem + env(safe-area-inset-top, 0px));
  left: calc(1rem + var(--app-safe-area-left));
  transform: translateY(calc(-100% - 0.75rem - env(safe-area-inset-top, 0px)));
}

.skip-link:focus {
  transform: translateY(0);
}

.layout-shell {
  padding-left: var(--app-safe-area-left);
  padding-right: var(--app-safe-area-right);
}

.layout-content {
  display: flex;
  min-height: 100dvh;
  flex-direction: column;
}

.main-content {
  flex: 1;
}

.with-bottom-nav {
  padding-bottom: calc(var(--app-bottom-nav-height) + env(safe-area-inset-bottom, 0px));
}

.sidebar {
  position: sticky;
  top: 0;
  height: 100dvh;
  overflow-y: auto;
  padding: 2rem 1rem;
}

@media (min-width: 64rem) {
  .layout-shell {
    display: grid;
    grid-template-columns: var(--app-sidebar-width) minmax(0, 1fr);
    padding-left: calc(2rem + var(--app-safe-area-left));
    padding-right: calc(2rem + var(--app-safe-area-right));
  }

  .with-bottom-nav {
    padding-bottom: 0;
  }
}
</style>
