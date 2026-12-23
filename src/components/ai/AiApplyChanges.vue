<script setup>
import AppIcon from '@/components/common/AppIcon.vue'

defineProps({
  preview: { type: Object, required: true },
})

const labels = {
  scheduled: '날짜 배치',
  moved: '날짜 이동',
  reordered: '순서 변경',
  returned: '후보지 복귀',
  restored: '재등록',
}

function position(place) {
  if (!place) return '미등록'
  if (place.dayNumber === null) return '후보지'
  return `DAY ${place.dayNumber} · ${place.visitOrder}번째`
}
</script>

<template>
  <section>
    <div role="status" class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 class="font-bold">
        {{
          preview.changes.length ? `장소 ${preview.changes.length}곳 변경` : '변경 사항이 없어요'
        }}
      </h3>
      <p class="text-sm text-muted">
        적용 후 일정 {{ preview.scheduledCount }}곳 · 후보지 {{ preview.candidateCount }}곳
      </p>
    </div>
    <ul v-if="preview.changes.length" class="mt-2 divide-y divide-border border-t border-border">
      <li v-for="{ type, before, after } in preview.changes" :key="after.placeId" class="py-3">
        <div class="flex items-start justify-between gap-2">
          <span class="min-w-0 text-body font-semibold">{{ after.name }}</span>
          <span
            class="shrink-0 rounded bg-brand-soft px-2 py-0.5 text-caption font-bold text-brand-hover"
          >
            {{ labels[type] }}
          </span>
        </div>
        <div class="mt-1 flex flex-wrap items-center gap-x-2 text-sm tabular-nums text-muted">
          <span><span class="sr-only">현재 </span>{{ position(before) }}</span>
          <AppIcon name="arrow" class="size-4" />
          <span class="font-semibold text-brand-hover">
            <span class="sr-only">적용 후 </span>{{ position(after) }}
          </span>
        </div>
      </li>
    </ul>
    <p v-else class="mt-2 text-sm text-muted">
      현재 공동 일정의 장소 배치와 방문 순서가 추천안 적용 결과와 같아요.
    </p>
  </section>
</template>
