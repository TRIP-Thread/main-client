<script setup>
import { computed, ref, watch } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { resolveAssetUrl } from '@/utils/asset'
import { formatPlaceMeta } from '@/utils/userProfile'

const props = defineProps({
  place: { type: Object, required: true },
})

const thumbnailSrc = computed(() => resolveAssetUrl(props.place.thumbnailUrl))
const metaLabel = computed(() => formatPlaceMeta(props.place.category, props.place.region))
const imageFailed = ref(false)

watch(thumbnailSrc, () => {
  imageFailed.value = false
})
</script>

<template>
  <RouterLink
    :to="`/places/${place.placeId}`"
    class="group flex items-center gap-3.5 rounded-card border border-border bg-surface p-3.5 transition-colors hover:border-brand/40 hover:bg-brand-soft/25 sm:gap-4 sm:p-4"
  >
    <span
      class="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-brand-soft text-brand"
    >
      <img
        v-if="thumbnailSrc && !imageFailed"
        :src="thumbnailSrc"
        :alt="place.name"
        loading="lazy"
        class="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        @error="imageFailed = true"
      />
      <AppIcon v-else name="pin" class="size-7" />
    </span>

    <div class="min-w-0 flex-1">
      <h3 class="truncate text-base font-bold text-ink group-hover:text-brand">
        {{ place.name }}
      </h3>
      <p v-if="metaLabel" class="mt-1 truncate text-caption font-semibold text-brand">
        {{ metaLabel }}
      </p>
      <p v-if="place.address" class="mt-1 truncate text-caption text-muted">
        {{ place.address }}
      </p>
    </div>

    <AppIcon
      name="chevron"
      class="size-5 text-muted transition-transform group-hover:translate-x-0.5"
    />
  </RouterLink>
</template>
