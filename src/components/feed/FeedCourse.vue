<script setup>
import { onMounted, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import AppIcon from '@/components/common/AppIcon.vue'
import { getPlaceCategoryLabel } from '@/utils/place'

const props = defineProps({
  days: { type: Array, required: true },
  postId: { type: [Number, String], default: null },
})
const route = useRoute()
const section = ref(null)

function placeLink(placeId) {
  if (!props.postId) return {}
  return {
    to: {
      name: 'place-detail',
      params: { placeId },
      query: { from: 'post', postId: props.postId },
    },
  }
}

onMounted(() => {
  if (props.postId && route.hash === '#course') {
    requestAnimationFrame(() => {
      section.value?.focus({ preventScroll: true })
      section.value?.scrollIntoView({ block: 'start' })
    })
  }
})
</script>

<template>
  <section
    :id="postId ? 'course' : undefined"
    ref="section"
    tabindex="-1"
    class="scroll-mt-20 rounded-control border border-border px-4"
    :aria-label="postId ? '여행 코스' : '공개 코스 미리보기'"
  >
    <h3 class="flex items-center gap-2 py-3 text-sm font-bold">
      <AppIcon name="trip" class="size-5 text-brand" />
      {{ postId ? '여행 코스' : '공개 코스 미리보기' }}
      <span class="ml-auto text-caption font-semibold text-muted">
        {{ days.length }}일 {{ days.reduce((sum, day) => sum + day.places.length, 0) }}곳
      </span>
    </h3>
    <details
      v-for="(day, index) in days"
      :key="day.dayNumber"
      :open="index === 0"
      class="group border-t border-border"
    >
      <summary
        class="flex min-h-12 cursor-pointer list-none items-center gap-2 text-sm font-bold text-brand [&::-webkit-details-marker]:hidden"
      >
        DAY {{ day.dayNumber }}
        <span class="text-caption font-medium text-muted">{{ day.places.length }}곳</span>
        <AppIcon name="chevron" class="ml-auto size-4 rotate-90 group-open:-rotate-90" />
      </summary>
      <ol class="pb-2">
        <li
          v-for="place in day.places"
          :key="place.placeId"
          class="relative before:absolute before:inset-y-0 before:left-3 before:w-px before:bg-border first:before:top-1/2 last:before:bottom-1/2"
        >
          <component
            :is="postId ? RouterLink : 'div'"
            v-bind="placeLink(place.placeId)"
            class="relative flex min-h-11 items-center gap-3 rounded-control py-1.5 text-sm font-semibold"
            :class="{ 'hover:bg-canvas hover:text-brand': postId }"
          >
            <span
              class="grid size-6 shrink-0 place-items-center rounded-full bg-brand-soft text-caption font-bold text-brand"
              >{{ place.visitOrder }}</span
            >
            <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ place.name }}</span>
            <span class="text-caption font-normal text-muted">{{
              getPlaceCategoryLabel(place.category)
            }}</span>
            <AppIcon v-if="postId" name="chevron" class="size-4 shrink-0 text-muted" />
          </component>
        </li>
      </ol>
    </details>
  </section>
</template>
