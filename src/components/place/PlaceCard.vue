<script setup>
import { computed, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import AppIcon from '@/components/common/AppIcon.vue'
import { resolveAssetUrl } from '@/utils/asset'
import { formatPlaceMeta } from '@/utils/place'

const props = defineProps({
  place: { type: Object, required: true },
  to: { type: [String, Object], default: null },
  interactive: { type: Boolean, default: false },
  selected: { type: Boolean, default: false },
  showBookmark: { type: Boolean, default: true },
})

const emit = defineEmits(['select'])

const imageFailed = ref(false)

watch(
  () => props.place?.thumbnailUrl,
  () => {
    imageFailed.value = false
  }
)

const resolvedThumbnail = computed(() => resolveAssetUrl(props.place?.thumbnailUrl))
const metaText = computed(() => formatPlaceMeta(props.place))
const isLink = computed(() => Boolean(props.to))
const isButton = computed(() => !isLink.value && props.interactive)

const rootClasses = computed(() => [
  'group flex w-full items-center gap-3.5 rounded-card border bg-surface p-3.5 text-left transition-colors sm:p-4',
  props.selected
    ? 'border-brand bg-brand-soft/40'
    : isLink.value || isButton.value
      ? 'border-border hover:border-brand'
      : 'border-border',
])

function handleSelect() {
  emit('select', props.place)
}
</script>

<template>
  <RouterLink v-if="isLink" :to="to" :class="rootClasses">
    <div class="relative size-[4.75rem] shrink-0 overflow-hidden rounded-xl bg-brand-soft">
      <img
        v-if="resolvedThumbnail && !imageFailed"
        :src="resolvedThumbnail"
        alt=""
        loading="lazy"
        class="size-full object-cover"
        @error="imageFailed = true"
      />
      <span v-else class="flex size-full items-center justify-center text-brand" aria-hidden="true">
        <AppIcon name="photo" class="size-6" />
      </span>
    </div>

    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <h3 class="min-w-0 truncate text-base font-bold text-ink">
          {{ place.name }}
        </h3>
        <span
          v-if="showBookmark && place.bookmarked"
          class="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-soft px-2 py-0.5 text-caption font-bold text-brand"
        >
          <AppIcon name="bookmark" class="size-3.5" />
          저장됨
        </span>
      </div>
      <p v-if="metaText" class="mt-1 truncate text-caption font-medium text-muted">
        {{ metaText }}
      </p>
      <p v-if="place.address" class="mt-1 truncate text-caption text-muted">
        {{ place.address }}
      </p>
    </div>

    <AppIcon name="chevron" class="size-5 shrink-0 text-muted group-hover:text-brand" />
  </RouterLink>

  <button
    v-else-if="isButton"
    type="button"
    :aria-pressed="selected"
    :class="rootClasses"
    @click="handleSelect"
  >
    <div class="relative size-[4.75rem] shrink-0 overflow-hidden rounded-xl bg-brand-soft">
      <img
        v-if="resolvedThumbnail && !imageFailed"
        :src="resolvedThumbnail"
        alt=""
        loading="lazy"
        class="size-full object-cover"
        @error="imageFailed = true"
      />
      <span v-else class="flex size-full items-center justify-center text-brand" aria-hidden="true">
        <AppIcon name="photo" class="size-6" />
      </span>
    </div>

    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span class="min-w-0 truncate text-base font-bold text-ink">
          {{ place.name }}
        </span>
        <span
          v-if="showBookmark && place.bookmarked"
          class="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-soft px-2 py-0.5 text-caption font-bold text-brand"
        >
          <AppIcon name="bookmark" class="size-3.5" />
          저장됨
        </span>
      </div>
      <span v-if="metaText" class="mt-1 block truncate text-caption font-medium text-muted">
        {{ metaText }}
      </span>
      <span v-if="place.address" class="mt-1 block truncate text-caption text-muted">
        {{ place.address }}
      </span>
    </div>

    <span
      v-if="selected"
      class="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand text-white"
      aria-hidden="true"
    >
      <AppIcon name="check" class="size-4" />
    </span>
    <AppIcon v-else name="chevron" class="size-5 shrink-0 text-muted group-hover:text-brand" />
  </button>

  <article v-else :class="rootClasses">
    <div class="relative size-[4.75rem] shrink-0 overflow-hidden rounded-xl bg-brand-soft">
      <img
        v-if="resolvedThumbnail && !imageFailed"
        :src="resolvedThumbnail"
        alt=""
        loading="lazy"
        class="size-full object-cover"
        @error="imageFailed = true"
      />
      <span v-else class="flex size-full items-center justify-center text-brand" aria-hidden="true">
        <AppIcon name="photo" class="size-6" />
      </span>
    </div>

    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <h3 class="min-w-0 truncate text-base font-bold text-ink">
          {{ place.name }}
        </h3>
        <span
          v-if="showBookmark && place.bookmarked"
          class="inline-flex shrink-0 items-center gap-1 rounded-md bg-brand-soft px-2 py-0.5 text-caption font-bold text-brand"
        >
          <AppIcon name="bookmark" class="size-3.5" />
          저장됨
        </span>
      </div>
      <p v-if="metaText" class="mt-1 truncate text-caption font-medium text-muted">
        {{ metaText }}
      </p>
      <p v-if="place.address" class="mt-1 truncate text-caption text-muted">
        {{ place.address }}
      </p>
    </div>
  </article>
</template>
