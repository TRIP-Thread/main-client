<script setup>
import AppIcon from '@/components/common/AppIcon.vue'

defineProps({
  icon: { type: String, default: 'trip' },
  title: { type: String, required: true },
  description: { type: String, required: true },
})

const isDevelopment = import.meta.env.DEV
</script>

<template>
  <section class="flex min-h-[55dvh] flex-col items-center justify-center text-center">
    <span
      class="mb-6 inline-flex size-20 items-center justify-center rounded-3xl bg-brand-soft text-brand"
    >
      <AppIcon :name="icon" class="size-9" />
    </span>
    <p class="mb-3 text-caption font-bold tracking-widest text-brand">COMING SOON</p>
    <h2 class="text-title font-bold">{{ title }}</h2>
    <p class="mt-3 max-w-sm text-body leading-relaxed text-muted">{{ description }}</p>
    <p class="mt-2 text-caption text-muted">이 화면의 기능은 준비 중이에요.</p>
    <RouterLink
      v-if="isDevelopment"
      to="/layout-preview"
      class="mt-8 inline-flex min-h-12 items-center gap-2 rounded-control border border-border px-5 text-sm font-semibold text-brand hover:bg-brand-soft"
    >
      공통 레이아웃 미리보기
      <AppIcon name="arrow" class="size-4" />
    </RouterLink>
  </section>
</template>
