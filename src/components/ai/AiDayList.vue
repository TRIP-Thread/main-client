<script setup>
import { ref } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { resolveAssetUrl } from '@/utils/asset'
import { getPlaceCategoryLabel } from '@/utils/ai'

defineProps({
  days: {
    type: Array,
    required: true,
  },
  currentTripDays: {
    type: Number,
    default: 0,
  },
})

const brokenImages = ref(new Set())

function getThumbnailSrc(dayNumber, place) {
  const src = resolveAssetUrl(place.thumbnailUrl)
  if (!src) return ''
  const key = `${dayNumber}:${place.placeId}:${src}`
  return brokenImages.value.has(key) ? '' : src
}

function handleImageError(dayNumber, place) {
  const src = resolveAssetUrl(place.thumbnailUrl)
  if (!src) return
  const next = new Set(brokenImages.value)
  next.add(`${dayNumber}:${place.placeId}:${src}`)
  brokenImages.value = next
}

function formatVisitOrder(visitOrder, fallbackIndex) {
  const value = Number.isInteger(visitOrder) && visitOrder > 0 ? visitOrder : fallbackIndex + 1
  return String(value).padStart(2, '0')
}
</script>

<template>
  <div class="space-y-6">
    <section
      v-for="day in days"
      :key="day.dayNumber"
      :aria-labelledby="`ai-day-${day.dayNumber}-title`"
      class="rounded-card border border-border bg-surface p-5 sm:p-6"
    >
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div class="flex flex-wrap items-center gap-2">
          <h3 :id="`ai-day-${day.dayNumber}-title`" class="text-heading font-bold text-ink">
            DAY {{ day.dayNumber }}
          </h3>
          <span
            class="rounded-lg bg-brand-soft px-2.5 py-0.5 text-caption font-semibold text-brand"
          >
            {{ day.isEmpty ? '자유 일정' : `${day.places.length}곳` }}
          </span>
        </div>
        <span
          v-if="currentTripDays > 0 && day.dayNumber > currentTripDays"
          class="rounded-lg bg-canvas px-2.5 py-1 text-caption font-semibold text-warning"
        >
          현재 여행 기간 초과 · 적용 시 후보지 이동
        </span>
      </div>

      <p
        v-if="day.isEmpty"
        class="mt-4 rounded-control bg-canvas px-4 py-6 text-center text-body text-muted"
      >
        {{ day.emptyLabel }}
      </p>

      <ol v-else class="mt-4 divide-y divide-border">
        <li
          v-for="(place, index) in day.places"
          :key="place.placeId"
          class="py-3 first:pt-0 last:pb-0"
        >
          <RouterLink
            :to="`/places/${encodeURIComponent(place.placeId)}`"
            class="group flex items-start gap-3 rounded-control p-2 -mx-2 transition-colors hover:bg-canvas"
          >
            <span
              class="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-caption font-bold text-brand"
            >
              {{ formatVisitOrder(place.visitOrder, index) }}
            </span>

            <div class="size-16 shrink-0 overflow-hidden rounded-control bg-canvas">
              <img
                v-if="getThumbnailSrc(day.dayNumber, place)"
                :src="getThumbnailSrc(day.dayNumber, place)"
                alt=""
                loading="lazy"
                class="size-full object-cover"
                @error="handleImageError(day.dayNumber, place)"
              />
              <span
                v-else
                class="flex size-full items-center justify-center text-muted"
                aria-hidden="true"
              >
                <AppIcon name="photo" class="size-6" />
              </span>
            </div>

            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-body font-bold text-ink group-hover:text-brand">
                  {{ place.name }}
                </span>
                <span
                  class="rounded-md bg-canvas px-2 py-0.5 text-caption font-semibold text-muted"
                >
                  {{ getPlaceCategoryLabel(place.category) }}
                </span>
              </div>
              <p v-if="place.reason" class="mt-1.5 text-sm leading-relaxed text-muted">
                {{ place.reason }}
              </p>
            </div>

            <AppIcon
              name="chevron"
              class="mt-1 size-5 shrink-0 text-muted group-hover:text-brand"
            />
          </RouterLink>
        </li>
      </ol>
    </section>
  </div>
</template>
