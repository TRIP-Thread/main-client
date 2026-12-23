<script setup>
defineProps({
  heading: {
    type: String,
    default: '추천 일정을 만들고 있어요',
  },
  description: {
    type: String,
    default: '공동 일정의 등록 장소와 여행 기간을 분석하고 있어요. 최대 30초 정도 걸릴 수 있어요.',
  },
})
</script>

<template>
  <section
    role="status"
    aria-live="polite"
    aria-busy="true"
    class="rounded-card border border-border bg-surface p-5 sm:p-6"
  >
    <div class="flex items-start gap-3">
      <span
        aria-hidden="true"
        class="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft"
      >
        <span class="size-3 rounded-full bg-brand motion-safe:animate-ping"></span>
      </span>
      <div class="min-w-0">
        <h3 class="text-heading font-bold text-ink">{{ heading }}</h3>
        <p class="mt-1.5 text-body text-muted">{{ description }}</p>
      </div>
    </div>

    <div aria-hidden="true" class="mt-6 space-y-3 motion-safe:animate-pulse">
      <div class="h-11 w-full rounded-control bg-canvas"></div>
      <div class="h-11 w-5/6 rounded-control bg-canvas"></div>
      <div class="h-11 w-2/3 rounded-control bg-canvas"></div>
    </div>

    <p class="mt-5 text-caption text-muted">
      완료될 때까지 잠시만 기다려 주세요. 기존 공동 일정은 변경되지 않아요.
    </p>
  </section>
</template>
