<script setup>
import { computed, ref, watch } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { resolveAssetUrl } from '@/utils/asset'
import { clampSlideIndex, formatPlaceCategory, getSlidePlace, sortFeedImages } from '@/utils/feed'

const SWIPE_THRESHOLD_PX = 40
const DIRECTION_LOCK_PX = 8

const props = defineProps({
  images: { type: Array, default: () => [] },
  placeQuery: { type: Object, default: undefined },
  showPlaceAddress: { type: Boolean, default: false },
  postLabel: { type: String, default: '게시물' },
  selectedIndex: { type: Number, default: null },
  showPagination: { type: Boolean, default: true },
  localPreviews: { type: Boolean, default: false },
})
const emit = defineEmits(['update:selectedIndex'])

const internalIndex = ref(0)
const failedSlides = ref({})
const dragOffsetX = ref(0)
const isSwiping = ref(false)

let touchStartX = 0
let touchStartY = 0
let swipeDirection = null

const sortedImages = computed(() => sortFeedImages(props.images))
const totalSlides = computed(() => sortedImages.value.length)
const currentIndex = computed(() =>
  clampSlideIndex(props.selectedIndex ?? internalIndex.value, totalSlides.value)
)
const hasMultiple = computed(() => totalSlides.value > 1)
const canGoPrev = computed(() => currentIndex.value > 0)
const canGoNext = computed(() => currentIndex.value < totalSlides.value - 1)

const imageSignature = computed(() =>
  sortedImages.value
    .map(
      (item, index) => `${item.postImageId ?? index}:${item.sortOrder ?? ''}:${item.imageUrl ?? ''}`
    )
    .join('|')
)

watch(imageSignature, () => {
  internalIndex.value = 0
  failedSlides.value = {}
  dragOffsetX.value = 0
  isSwiping.value = false
  swipeDirection = null
})

const slides = computed(() =>
  sortedImages.value.map((image, index) => {
    const key = String(image.postImageId ?? `${image.sortOrder ?? index}-${image.imageUrl ?? ''}`)
    return {
      key,
      index,
      image,
      src:
        props.localPreviews && image.imageUrl?.startsWith('blob:')
          ? image.imageUrl
          : resolveAssetUrl(image.imageUrl),
      alt: image.place?.name
        ? `${image.place.name} 사진 (${index + 1}/${totalSlides.value})`
        : `${props.postLabel} 사진 (${index + 1}/${totalSlides.value})`,
    }
  })
)

const currentPlace = computed(() => getSlidePlace(sortedImages.value, currentIndex.value))
const currentPlaceCategory = computed(() => formatPlaceCategory(currentPlace.value?.category))

const trackStyle = computed(() => ({
  transform: `translateX(calc(-${currentIndex.value * 100}% + ${dragOffsetX.value}px))`,
}))

function goToSlide(index) {
  const selected = clampSlideIndex(index, totalSlides.value)
  if (props.selectedIndex === null) internalIndex.value = selected
  else emit('update:selectedIndex', selected)
}

function goPrev() {
  if (canGoPrev.value) goToSlide(currentIndex.value - 1)
}

function goNext() {
  if (canGoNext.value) goToSlide(currentIndex.value + 1)
}

function markSlideFailed(key) {
  failedSlides.value = { ...failedSlides.value, [key]: true }
}

function onTouchStart(event) {
  if (!hasMultiple.value || event.touches.length !== 1) return
  const touch = event.touches[0]
  touchStartX = touch.clientX
  touchStartY = touch.clientY
  dragOffsetX.value = 0
  isSwiping.value = false
  swipeDirection = null
}

function onTouchMove(event) {
  if (!hasMultiple.value || event.touches.length !== 1) return
  const touch = event.touches[0]
  const dx = touch.clientX - touchStartX
  const dy = touch.clientY - touchStartY

  if (!swipeDirection) {
    if (Math.abs(dx) < DIRECTION_LOCK_PX && Math.abs(dy) < DIRECTION_LOCK_PX) return
    swipeDirection = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical'
  }

  if (swipeDirection !== 'horizontal') return

  isSwiping.value = true
  const pullingPastEdge = (!canGoPrev.value && dx > 0) || (!canGoNext.value && dx < 0)
  dragOffsetX.value = pullingPastEdge ? Math.round(dx / 3) : dx
}

function resetTouchState() {
  dragOffsetX.value = 0
  isSwiping.value = false
  swipeDirection = null
}

function onTouchEnd() {
  if (swipeDirection === 'horizontal') {
    if (dragOffsetX.value <= -SWIPE_THRESHOLD_PX && canGoNext.value) {
      goNext()
    } else if (dragOffsetX.value >= SWIPE_THRESHOLD_PX && canGoPrev.value) {
      goPrev()
    }
  }
  resetTouchState()
}
</script>

<template>
  <div>
    <div
      v-if="slides.length"
      role="region"
      aria-roledescription="carousel"
      :aria-label="`${postLabel} 사진 캐러셀`"
      tabindex="0"
      class="relative overflow-hidden rounded-control bg-canvas select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      :class="{ 'touch-pan-y': hasMultiple }"
      @keydown.left.prevent="goPrev"
      @keydown.right.prevent="goNext"
      @touchstart.passive="onTouchStart"
      @touchmove.passive="onTouchMove"
      @touchend="onTouchEnd"
      @touchcancel="resetTouchState"
    >
      <div
        class="flex aspect-[4/3] max-h-[26rem] w-full"
        :class="
          isSwiping
            ? ''
            : 'transition-transform duration-300 ease-out motion-reduce:transition-none'
        "
        :style="trackStyle"
      >
        <div
          v-for="slide in slides"
          :key="slide.key"
          class="relative flex h-full w-full shrink-0 items-center justify-center bg-canvas"
          :aria-hidden="slide.index !== currentIndex"
        >
          <img
            v-if="slide.src && !failedSlides[slide.key]"
            :src="slide.src"
            :alt="slide.alt"
            :loading="slide.index === 0 ? 'eager' : 'lazy'"
            draggable="false"
            class="size-full object-cover"
            @error="markSlideFailed(slide.key)"
          />
          <div
            v-else
            class="flex size-full flex-col items-center justify-center gap-2 bg-brand-soft/60 px-4 text-center text-brand"
          >
            <AppIcon name="photo" class="size-10" />
            <span class="text-caption font-medium text-muted">이미지를 불러올 수 없어요</span>
          </div>
        </div>
      </div>

      <span
        v-if="hasMultiple || localPreviews"
        aria-live="polite"
        class="pointer-events-none absolute top-3 right-3 rounded-full bg-ink/75 px-2.5 py-1 text-caption font-bold tabular-nums text-white"
      >
        {{ currentIndex + 1 }} / {{ totalSlides }}
      </span>

      <button
        v-if="hasMultiple && canGoPrev"
        type="button"
        aria-label="이전 사진"
        class="absolute top-1/2 left-2.5 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-ink shadow-sm transition-colors hover:bg-surface hover:text-brand"
        @click="goPrev"
      >
        <AppIcon name="back" class="size-5" />
      </button>

      <button
        v-if="hasMultiple && canGoNext"
        type="button"
        aria-label="다음 사진"
        class="absolute top-1/2 right-2.5 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-ink shadow-sm transition-colors hover:bg-surface hover:text-brand"
        @click="goNext"
      >
        <AppIcon name="chevron" class="size-5" />
      </button>
    </div>

    <div
      v-else
      class="flex aspect-[4/3] max-h-[20rem] w-full flex-col items-center justify-center gap-2 rounded-control bg-canvas text-muted"
    >
      <AppIcon name="photo" class="size-10" />
      <span class="text-caption">등록된 사진이 없어요</span>
    </div>

    <div
      v-if="hasMultiple && showPagination"
      class="mt-2.5 flex items-center justify-center gap-1.5"
      role="group"
      aria-label="사진 순서 선택"
    >
      <button
        v-for="slide in slides"
        :key="`dot-${slide.key}`"
        type="button"
        :aria-label="`${slide.index + 1}번째 사진 보기`"
        :aria-current="slide.index === currentIndex ? 'true' : undefined"
        class="inline-flex size-6 items-center justify-center rounded-full"
        @click="goToSlide(slide.index)"
      >
        <span
          aria-hidden="true"
          class="block rounded-full transition-all"
          :class="slide.index === currentIndex ? 'h-2 w-4 bg-brand' : 'size-1.5 bg-border'"
        />
      </button>
    </div>

    <slot name="place" :place="currentPlace">
      <div v-if="currentPlace" class="mt-3">
        <RouterLink
          :to="{
            name: 'place-detail',
            params: { placeId: currentPlace.placeId },
            query: placeQuery,
          }"
          class="inline-flex min-h-10 max-w-full items-center gap-1.5 rounded-control bg-brand-soft px-3 py-2 text-sm font-bold text-brand transition-colors hover:bg-brand hover:text-white"
        >
          <AppIcon name="pin" class="size-[1.125rem] shrink-0" />
          <span class="min-w-0 truncate underline decoration-current/60 underline-offset-2">
            {{ currentPlace.name }}
          </span>
          <AppIcon name="chevron" class="size-4 shrink-0" />
        </RouterLink>
        <p
          v-if="showPlaceAddress && (currentPlace.address || currentPlaceCategory)"
          class="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-caption text-muted"
        >
          <span v-if="currentPlaceCategory" class="font-semibold text-ink">
            {{ currentPlaceCategory }}
          </span>
          <span v-if="currentPlaceCategory && currentPlace.address" aria-hidden="true">·</span>
          <span v-if="currentPlace.address">{{ currentPlace.address }}</span>
        </p>
      </div>
    </slot>
  </div>
</template>
