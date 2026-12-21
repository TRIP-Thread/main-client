<script setup>
import AppIcon from './AppIcon.vue'

defineProps({
  title: { type: String, required: true },
  showBack: { type: Boolean, default: false },
  brand: { type: Boolean, default: false },
})

defineEmits(['back'])
</script>

<template>
  <header class="app-header sticky top-0 z-30 shrink-0 border-b border-border bg-surface">
    <div class="flex min-h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
      <button
        v-if="showBack"
        type="button"
        class="icon-button -ml-2"
        aria-label="이전 화면으로 돌아가기"
        @click="$emit('back')"
      >
        <AppIcon name="back" />
      </button>
      <h1
        class="min-w-0 flex-1 text-heading font-bold tracking-tight"
        :class="brand ? 'text-brand' : 'text-ink'"
      >
        {{ title }}
      </h1>
      <div v-if="$slots.actions" class="flex shrink-0 items-center gap-1">
        <slot name="actions" />
      </div>
    </div>
  </header>
</template>

<style scoped>
.app-header {
  padding-top: env(safe-area-inset-top, 0px);
}
</style>
