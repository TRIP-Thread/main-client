<script setup>
import { ref } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { getPostThumbnailUrl } from '@/utils/userProfile'

defineProps({
  posts: { type: Array, required: true },
  isLoading: { type: Boolean, default: false },
  isLoadingMore: { type: Boolean, default: false },
  hasNext: { type: Boolean, default: false },
  errorMessage: { type: String, default: '' },
  emptyTitle: { type: String, default: '아직 작성한 게시물이 없어요' },
  emptyDescription: { type: String, default: '공유된 여행 이야기가 여기에 표시돼요.' },
  emptyActionTo: { type: String, default: '' },
  emptyActionLabel: { type: String, default: '' },
})

const emit = defineEmits(['load-more', 'retry'])

const failedImages = ref({})

function markImageFailed(postId) {
  failedImages.value = { ...failedImages.value, [postId]: true }
}

function getPostLabel(post) {
  const firstPlace = post.images?.[0]?.place?.name
  if (firstPlace) return `${firstPlace} 게시물 상세 보기`
  const snippet = typeof post.content === 'string' ? post.content.trim().slice(0, 24) : ''
  return snippet ? `${snippet} 게시물 상세 보기` : '게시물 상세 보기'
}
</script>

<template>
  <div>
    <div
      v-if="isLoading && !posts.length"
      role="status"
      aria-label="게시물을 불러오는 중이에요."
      class="grid grid-cols-3 gap-1.5 sm:gap-2.5"
    >
      <div
        v-for="slot in 6"
        :key="slot"
        aria-hidden="true"
        class="aspect-square rounded-lg bg-canvas motion-safe:animate-pulse"
      ></div>
    </div>

    <div
      v-else-if="errorMessage && !posts.length"
      class="rounded-card border border-border px-6 py-10 text-center"
    >
      <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
      <button
        type="button"
        class="mt-4 min-h-12 rounded-control bg-brand-soft px-5 text-sm font-semibold text-brand hover:bg-brand hover:text-white"
        @click="emit('retry')"
      >
        다시 시도
      </button>
    </div>

    <div
      v-else-if="!posts.length"
      class="flex min-h-[34dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
    >
      <span
        class="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-brand-soft text-brand"
      >
        <AppIcon name="photo" class="size-7" />
      </span>
      <h3 class="text-heading font-bold">{{ emptyTitle }}</h3>
      <p class="mt-2 text-body text-muted">{{ emptyDescription }}</p>
      <RouterLink
        v-if="emptyActionTo && emptyActionLabel"
        :to="emptyActionTo"
        class="mt-6 inline-flex min-h-12 items-center rounded-control bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-hover"
      >
        {{ emptyActionLabel }}
      </RouterLink>
    </div>

    <template v-else>
      <ul class="grid grid-cols-3 gap-1.5 sm:gap-2.5">
        <li v-for="post in posts" :key="post.postId">
          <RouterLink
            :to="`/posts/${post.postId}`"
            :aria-label="getPostLabel(post)"
            class="group relative block aspect-square overflow-hidden rounded-lg bg-canvas focus-visible:outline-offset-2"
          >
            <img
              v-if="getPostThumbnailUrl(post) && !failedImages[post.postId]"
              :src="getPostThumbnailUrl(post)"
              :alt="post.images?.[0]?.place?.name || '게시물 사진'"
              loading="lazy"
              class="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
              @error="markImageFailed(post.postId)"
            />
            <span
              v-else
              class="flex size-full items-center justify-center bg-brand-soft text-brand"
            >
              <AppIcon name="photo" class="size-7" />
            </span>

            <span
              v-if="post.aiGenerated"
              class="absolute top-1.5 left-1.5 rounded-md bg-ink/75 px-1.5 py-0.5 text-[0.6875rem] font-bold text-white"
            >
              AI 생성
            </span>
            <span
              v-if="post.images && post.images.length > 1"
              class="absolute top-1.5 right-1.5 rounded-md bg-ink/70 px-1.5 py-0.5 text-[0.6875rem] font-semibold text-white"
            >
              {{ post.images.length }}장
            </span>
          </RouterLink>
        </li>
      </ul>

      <div v-if="errorMessage" class="mt-5 rounded-card border border-border px-5 py-4 text-center">
        <p role="alert" class="text-sm text-danger">{{ errorMessage }}</p>
        <button
          type="button"
          :disabled="isLoadingMore"
          class="mt-3 min-h-11 rounded-control bg-brand-soft px-4 text-sm font-semibold text-brand hover:bg-brand hover:text-white disabled:opacity-60"
          @click="emit('load-more')"
        >
          다시 불러오기
        </button>
      </div>

      <div v-else-if="hasNext || isLoadingMore" class="mt-6 text-center">
        <p v-if="isLoadingMore" role="status" class="py-3 text-sm text-muted">
          게시물을 더 불러오는 중이에요.
        </p>
        <button
          v-else
          type="button"
          class="min-h-12 rounded-control border border-border px-6 text-sm font-semibold text-brand hover:bg-brand-soft"
          @click="emit('load-more')"
        >
          게시물 더 불러오기
        </button>
      </div>
    </template>
  </div>
</template>
