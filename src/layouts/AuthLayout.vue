<script setup>
import AppIcon from '@/components/common/AppIcon.vue'
</script>

<template>
  <div class="auth-layout flex min-h-dvh flex-col bg-surface">
    <main
      id="main-content"
      tabindex="-1"
      class="mx-auto my-auto w-full max-w-[27.5rem] px-5 py-8 sm:px-6"
    >
      <div
        class="flex min-h-14 items-center justify-center gap-2 text-heading font-extrabold tracking-tight text-brand"
      >
        <span class="grid size-9 place-items-center rounded-control bg-brand text-white">
          <AppIcon name="trip" class="size-[1.375rem]" />
        </span>
        TRIP THREAD
      </div>
      <slot />
    </main>
  </div>
</template>

<style scoped>
.auth-layout {
  padding: env(safe-area-inset-top, 0px) var(--app-safe-area-right) env(safe-area-inset-bottom, 0px)
    var(--app-safe-area-left);
}
</style>
