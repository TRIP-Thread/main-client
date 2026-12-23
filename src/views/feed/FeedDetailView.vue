<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useFeedStore } from '@/stores/feed'
import { fetchPostDetail } from '@/api/feed'
import TripShareDialog from '@/components/chat/TripShareDialog.vue'
import TripShareFeedback from '@/components/chat/TripShareFeedback.vue'
import AppIcon from '@/components/common/AppIcon.vue'
import FeedCard from '@/components/feed/FeedCard.vue'
import { getFeedErrorMessage, isFeedPostNotFound, isValidPostId } from '@/utils/feed'

const props = defineProps({
  postId: { type: String, required: true },
})

const router = useRouter()
const feed = useFeedStore()

const post = ref(null)
const isLoading = ref(false)
const isNotFound = ref(false)
const errorMessage = ref('')
const canRetry = ref(false)
const shareTarget = ref(null)
const sharedTrip = ref(null)

let controller = null

async function loadPost() {
  controller?.abort()
  shareTarget.value = null
  sharedTrip.value = null
  post.value = null
  isNotFound.value = false
  errorMessage.value = ''
  canRetry.value = false

  if (!isValidPostId(props.postId)) {
    isLoading.value = false
    isNotFound.value = true
    errorMessage.value = '존재하지 않거나 삭제된 게시물이에요.'
    return
  }

  const request = new AbortController()
  controller = request
  isLoading.value = true

  try {
    const detail = await fetchPostDetail(props.postId, { signal: request.signal })
    if (!request.signal.aborted) {
      post.value = detail
      const { content, updatedAt, liked, likeCount } = detail
      feed.updatePost(props.postId, { content, updatedAt, liked, likeCount })
    }
  } catch (error) {
    if (request.signal.aborted) return
    if (isFeedPostNotFound(error)) {
      if (feed.posts.some((item) => String(item.postId) === props.postId)) feed.reset()
      isNotFound.value = true
      errorMessage.value = '존재하지 않거나 삭제된 게시물이에요.'
      return
    }
    const status = error?.response?.status
    canRetry.value = !status || status >= 500 || status === 429
    errorMessage.value = getFeedErrorMessage(
      error,
      '게시물을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (!request.signal.aborted) {
      isLoading.value = false
      controller = null
    }
  }
}

function handleLikeUpdated({ liked, likeCount }) {
  if (!post.value) return
  post.value = {
    ...post.value,
    liked,
    likeCount,
  }
}

function handlePostDeleted() {
  router.replace({ name: 'home', state: { deletedPost: true } })
}

function openShareModal(target) {
  sharedTrip.value = null
  shareTarget.value = target
}

watch(() => props.postId, loadPost, { immediate: true })

onBeforeUnmount(() => {
  controller?.abort()
})
</script>

<template>
  <section aria-labelledby="feed-detail-heading" class="mx-auto w-full max-w-2xl">
    <h2 id="feed-detail-heading" class="sr-only">게시물 상세</h2>

    <div
      v-if="isLoading"
      role="status"
      class="rounded-card border border-border bg-surface p-4 sm:p-5 motion-safe:animate-pulse"
    >
      <p class="sr-only">게시물을 불러오는 중이에요.</p>
      <div class="flex items-center gap-3">
        <div class="size-10 rounded-full bg-canvas" />
        <div class="space-y-2">
          <div class="h-4 w-28 rounded-control bg-canvas" />
          <div class="h-3 w-16 rounded-control bg-canvas" />
        </div>
      </div>
      <div class="mt-4 aspect-[4/3] w-full rounded-control bg-canvas" />
      <div class="mt-4 h-9 w-44 rounded-control bg-brand-soft/70" />
      <div class="mt-4 space-y-2">
        <div class="h-4 w-full rounded-control bg-canvas" />
        <div class="h-4 w-5/6 rounded-control bg-canvas" />
      </div>
    </div>

    <div
      v-else-if="isNotFound"
      class="flex min-h-[45dvh] flex-col items-center justify-center rounded-card bg-canvas px-6 py-12 text-center"
    >
      <span
        class="mb-4 inline-flex size-16 items-center justify-center rounded-2xl bg-brand-soft text-brand"
      >
        <AppIcon name="photo" class="size-8" />
      </span>
      <h3 class="text-heading font-bold text-ink">게시물을 찾을 수 없어요</h3>
      <p role="alert" class="mt-2 max-w-sm text-body text-muted">
        {{ errorMessage }}
      </p>
      <RouterLink
        to="/"
        class="mt-6 inline-flex min-h-12 items-center justify-center gap-1.5 rounded-control bg-brand px-6 text-sm font-bold text-white hover:bg-brand-hover"
      >
        <AppIcon name="back" class="size-4" />
        <span>피드로 돌아가기</span>
      </RouterLink>
    </div>

    <div
      v-else-if="errorMessage"
      class="rounded-card border border-border bg-surface px-6 py-10 text-center"
    >
      <p role="alert" class="text-body text-danger">{{ errorMessage }}</p>
      <div class="mt-5 flex flex-wrap items-center justify-center gap-3">
        <button
          v-if="canRetry"
          type="button"
          class="min-h-12 rounded-control bg-brand-soft px-5 text-sm font-bold text-brand hover:bg-brand hover:text-white"
          @click="loadPost"
        >
          다시 시도
        </button>
        <RouterLink
          to="/"
          class="inline-flex min-h-12 items-center rounded-control border border-border px-5 text-sm font-bold text-ink hover:bg-canvas"
        >
          피드로 돌아가기
        </RouterLink>
      </div>
    </div>

    <template v-else-if="post">
      <TripShareFeedback v-if="sharedTrip" :trip="sharedTrip" class="mb-4" />
      <FeedCard
        :post="post"
        mode="detail"
        @like-updated="handleLikeUpdated"
        @deleted="handlePostDeleted"
        @share="openShareModal"
      />

      <div class="mt-4">
        <RouterLink
          to="/"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 text-sm font-bold text-brand hover:bg-brand-soft"
        >
          <AppIcon name="back" class="size-4" />
          <span>피드로 돌아가기</span>
        </RouterLink>
      </div>
    </template>

    <TripShareDialog
      v-if="shareTarget"
      :target="shareTarget"
      @shared="sharedTrip = $event"
      @close="shareTarget = null"
    />
  </section>
</template>
