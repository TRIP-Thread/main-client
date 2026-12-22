<script setup>
import { computed, useId } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'

const props = defineProps({
  aiSummary: { type: Object, default: null },
})

const headingId = useId()

const summaryText = computed(() => {
  const text = props.aiSummary?.summaryText
  return typeof text === 'string' ? text.trim() : ''
})
</script>

<template>
  <section
    :aria-labelledby="headingId"
    class="rounded-card p-5 sm:p-6"
    :class="summaryText ? 'bg-brand-soft' : 'bg-canvas'"
  >
    <div class="flex flex-wrap items-center gap-2">
      <AppIcon name="trip" class="size-5" :class="summaryText ? 'text-brand' : 'text-muted'" />
      <h2
        :id="headingId"
        class="text-base font-bold"
        :class="summaryText ? 'text-brand' : 'text-ink'"
      >
        AI 장소 요약
      </h2>
      <span
        v-if="summaryText"
        class="rounded-md bg-surface/85 px-2 py-0.5 text-caption font-bold text-brand"
      >
        AI 생성
      </span>
    </div>

    <template v-if="summaryText">
      <p class="mt-3 whitespace-pre-line text-body leading-relaxed text-ink">
        {{ summaryText }}
      </p>
      <p class="mt-3 text-caption text-muted">AI 생성 정보 · 방문 전 최신 정보를 확인하세요.</p>
    </template>

    <p v-else class="mt-2.5 text-body leading-relaxed text-muted">
      현재 요약 정보를 불러올 수 없어요. 기본 장소 정보와 지도는 이용할 수 있어요.
    </p>
  </section>
</template>
