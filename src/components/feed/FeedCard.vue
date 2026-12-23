<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { deletePost, likePost, unlikePost } from '@/api/feed'
import { useFeedStore } from '@/stores/feed'
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'vue-router'
import AppIcon from '@/components/common/AppIcon.vue'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import FeedImageCarousel from '@/components/feed/FeedImageCarousel.vue'
import FeedCourse from '@/components/feed/FeedCourse.vue'
import { resolveAssetUrl } from '@/utils/asset'
import {
  buildPostSharePayload,
  formatRelativeTime,
  getFeedAuthorPresentation,
  getFeedErrorMessage,
} from '@/utils/feed'

const props = defineProps({
  post: { type: Object, required: true },
  mode: {
    type: String,
    default: 'list',
    validator: (value) => ['list', 'detail'].includes(value),
  },
})

const emit = defineEmits(['like-updated', 'deleted', 'share'])

const feed = useFeedStore()
const auth = useAuthStore()
const router = useRouter()
const avatarFailed = ref(false)
const menuOpen = ref(false)
const menuRoot = ref(null)
const isLiking = ref(false)
const isDeleting = ref(false)
const deleteModalOpen = ref(false)
const actionError = ref('')

let isActive = true

const authorMeta = computed(() => getFeedAuthorPresentation(props.post))
const resolvedAvatarUrl = computed(() => resolveAssetUrl(authorMeta.value.profileImageUrl))
const relativeTime = computed(() => formatRelativeTime(props.post.createdAt))
const likeCount = computed(() => Math.max(0, Number(props.post.likeCount ?? 0)))
const detailPath = computed(() => `/posts/${encodeURIComponent(props.post.postId)}`)
const editLocation = computed(() => ({ name: 'post-edit', params: { postId: props.post.postId } }))
const isEdited = computed(() =>
  Boolean(
    props.post.updatedAt && props.post.createdAt && props.post.updatedAt !== props.post.createdAt
  )
)

watch(resolvedAvatarUrl, () => {
  avatarFailed.value = false
})

watch(
  () => props.post.postId,
  () => {
    menuOpen.value = false
    actionError.value = ''
    deleteModalOpen.value = false
  }
)

function handleDocumentPointerDown(event) {
  if (!menuRoot.value?.contains(event.target)) {
    menuOpen.value = false
  }
}

function handleDocumentKeyDown(event) {
  if (event.key === 'Escape') {
    menuOpen.value = false
  }
}

function detachMenuListeners() {
  document.removeEventListener('pointerdown', handleDocumentPointerDown)
  document.removeEventListener('keydown', handleDocumentKeyDown)
}

watch(menuOpen, (opened) => {
  if (opened) {
    document.addEventListener('pointerdown', handleDocumentPointerDown)
    document.addEventListener('keydown', handleDocumentKeyDown)
  } else {
    detachMenuListeners()
  }
})

onBeforeUnmount(() => {
  isActive = false
  detachMenuListeners()
})

function toggleMenu() {
  menuOpen.value = !menuOpen.value
}

function openDeleteConfirm() {
  menuOpen.value = false
  actionError.value = ''
  deleteModalOpen.value = true
}

function handleDeleteModalOpenChange(nextOpen) {
  if (!isDeleting.value) {
    deleteModalOpen.value = nextOpen
  }
}

async function handleToggleLike() {
  if (isLiking.value) return
  const targetPostId = props.post.postId
  const revision = auth.sessionRevision
  const wasLiked = Boolean(props.post.liked)
  isLiking.value = true
  actionError.value = ''

  try {
    const result = wasLiked ? await unlikePost(targetPostId) : await likePost(targetPostId)
    if (revision !== auth.sessionRevision) return
    const change = {
      postId: result?.postId ?? targetPostId,
      liked: typeof result?.liked === 'boolean' ? result.liked : !wasLiked,
      likeCount: Number.isFinite(Number(result?.likeCount))
        ? Number(result.likeCount)
        : Math.max(0, likeCount.value + (wasLiked ? -1 : 1)),
    }
    feed.updatePost(targetPostId, change)
    if (isActive && String(props.post.postId) === String(targetPostId)) emit('like-updated', change)
  } catch (error) {
    if (!isActive) return
    actionError.value = getFeedErrorMessage(
      error,
      '좋아요 상태를 변경하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (isActive) isLiking.value = false
  }
}

function handleShareClick() {
  emit('share', buildPostSharePayload(props.post))
}

async function handleConfirmDelete() {
  if (isDeleting.value) return
  const targetPostId = props.post.postId
  const revision = auth.sessionRevision
  isDeleting.value = true
  actionError.value = ''

  try {
    await deletePost(targetPostId)
    if (revision !== auth.sessionRevision) return
    feed.reset()
    if (!isActive) {
      if (router.currentRoute.value.name === 'home') void feed.loadFeed({ reset: true })
      return
    }
    deleteModalOpen.value = false
    emit('deleted', targetPostId)
  } catch (error) {
    if (!isActive) return
    deleteModalOpen.value = false
    actionError.value = getFeedErrorMessage(
      error,
      '게시물을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.'
    )
  } finally {
    if (isActive) isDeleting.value = false
  }
}
</script>

<template>
  <article class="rounded-card border border-border bg-surface p-4 sm:p-5">
    <header class="flex items-center justify-between gap-3">
      <RouterLink
        v-if="!authorMeta.isAi && authorMeta.profileTo"
        :to="authorMeta.profileTo"
        class="group flex min-w-0 items-center gap-3 rounded-control py-0.5 pr-2"
      >
        <span
          aria-hidden="true"
          class="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-soft text-sm font-bold text-brand"
        >
          <img
            v-if="resolvedAvatarUrl && !avatarFailed"
            :src="resolvedAvatarUrl"
            alt=""
            class="size-full object-cover"
            @error="avatarFailed = true"
          />
          <span v-else>{{ authorMeta.avatarText }}</span>
        </span>
        <span class="min-w-0">
          <span class="block truncate text-body font-bold text-ink group-hover:text-brand">
            {{ authorMeta.displayName }}
          </span>
          <time
            v-if="relativeTime"
            :datetime="post.createdAt"
            class="block text-caption text-muted"
          >
            {{ relativeTime }}
          </time>
        </span>
      </RouterLink>

      <div v-else class="flex min-w-0 items-center gap-3 py-0.5">
        <span
          aria-hidden="true"
          class="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand"
        >
          {{ authorMeta.avatarText }}
        </span>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="truncate text-body font-bold text-ink">{{ authorMeta.displayName }}</span>
            <span
              v-if="authorMeta.isAi"
              class="inline-flex shrink-0 items-center rounded-md bg-brand-soft px-2 py-0.5 text-caption font-bold text-brand"
            >
              {{ authorMeta.badgeLabel }}
            </span>
          </div>
          <p class="text-caption text-muted">
            <span v-if="authorMeta.subtitle">{{ authorMeta.subtitle }}</span>
            <span v-if="authorMeta.subtitle && relativeTime" aria-hidden="true"> · </span>
            <time v-if="relativeTime" :datetime="post.createdAt">{{ relativeTime }}</time>
          </p>
        </div>
      </div>

      <div v-if="authorMeta.canManage" ref="menuRoot" class="relative shrink-0">
        <button
          type="button"
          class="icon-button -mr-2 text-muted"
          aria-label="게시물 관리 메뉴"
          aria-haspopup="menu"
          :aria-expanded="menuOpen"
          @click="toggleMenu"
        >
          <AppIcon name="more" class="size-5" />
        </button>

        <div
          v-if="menuOpen"
          role="menu"
          aria-label="게시물 관리"
          class="absolute top-full right-0 z-20 mt-1 min-w-36 overflow-hidden rounded-control border border-border bg-surface py-1 shadow-lg"
        >
          <RouterLink
            :to="editLocation"
            role="menuitem"
            class="flex min-h-11 items-center px-4 text-sm font-semibold text-ink hover:bg-canvas"
            @click="menuOpen = false"
          >
            본문 수정
          </RouterLink>
          <button
            type="button"
            role="menuitem"
            class="flex min-h-11 w-full items-center px-4 text-left text-sm font-semibold text-danger hover:bg-danger/5"
            @click="openDeleteConfirm"
          >
            게시물 삭제
          </button>
        </div>
      </div>
    </header>

    <p
      v-if="authorMeta.isAi"
      class="mt-3 rounded-control bg-brand-soft/75 px-3 py-2 text-caption text-ink"
    >
      <span class="font-bold text-brand">{{ authorMeta.badgeLabel }}</span>
      <span aria-hidden="true"> · </span>
      <span>{{ authorMeta.noticeText }}</span>
    </p>

    <FeedImageCarousel
      :images="post.images"
      :selected-index="feed.slideIndexes[post.postId] ?? 0"
      @update:selected-index="feed.slideIndexes[post.postId] = $event"
      :place-query="mode === 'detail' ? { from: 'post', postId: post.postId } : { from: 'feed' }"
      :show-place-address="mode === 'detail'"
      :post-label="authorMeta.displayName"
      class="mt-3"
    />

    <div class="mt-3 flex items-center justify-between gap-2">
      <div class="flex items-center gap-2">
        <button
          type="button"
          :disabled="isLiking"
          :aria-pressed="Boolean(post.liked)"
          :aria-label="post.liked ? '좋아요 취소' : '좋아요'"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 -ml-2 text-sm font-bold text-ink transition-colors hover:bg-brand-soft disabled:opacity-60"
          @click="handleToggleLike"
        >
          <AppIcon
            name="heart"
            class="size-6 transition-colors"
            :class="post.liked ? 'fill-brand text-brand' : 'text-ink'"
          />
          <span class="tabular-nums">{{ likeCount.toLocaleString('ko-KR') }}</span>
        </button>

        <button
          type="button"
          aria-label="여행방에 공유"
          class="inline-flex min-h-11 items-center gap-1.5 rounded-control px-2.5 text-sm font-semibold text-muted transition-colors hover:bg-brand-soft hover:text-brand"
          @click="handleShareClick"
        >
          <AppIcon name="share" class="size-5" />
          <span>공유</span>
        </button>
      </div>

      <RouterLink
        v-if="mode === 'list'"
        :to="detailPath"
        class="inline-flex min-h-11 items-center gap-1 rounded-control px-2.5 text-caption font-bold text-brand hover:bg-brand-soft"
      >
        <span>상세 보기</span>
        <AppIcon name="chevron" class="size-4" />
      </RouterLink>
    </div>

    <div class="mt-2">
      <p
        class="whitespace-pre-line break-words text-body leading-relaxed text-ink"
        :class="mode === 'list' ? 'line-clamp-4' : ''"
      >
        {{ post.content }}
      </p>
      <p class="mt-2 text-caption text-muted">
        <span>좋아요 {{ likeCount.toLocaleString('ko-KR') }}개</span>
        <span v-if="mode === 'detail' && isEdited"> · 수정됨</span>
      </p>
    </div>

    <RouterLink
      v-if="mode === 'list' && post.courseSummary"
      :to="`${detailPath}#course`"
      class="mt-4 flex min-h-11 items-center gap-2 rounded-control bg-brand-soft px-3 text-sm font-bold text-brand hover:text-brand-hover"
    >
      <AppIcon name="trip" class="size-5" />
      코스 보기 · {{ post.courseSummary.dayCount }}일 {{ post.courseSummary.placeCount }}곳
      <AppIcon name="chevron" class="ml-auto size-4" />
    </RouterLink>
    <FeedCourse
      v-if="mode === 'detail' && post.course?.days.length"
      :days="post.course.days"
      :post-id="post.postId"
      class="mt-4"
    />

    <div
      v-if="mode === 'detail' && authorMeta.canManage"
      class="mt-5 flex flex-wrap gap-2.5 border-t border-border pt-4"
    >
      <RouterLink
        :to="editLocation"
        class="inline-flex min-h-11 flex-1 items-center justify-center rounded-control border border-border px-4 text-sm font-bold text-ink hover:bg-canvas"
      >
        본문 수정
      </RouterLink>
      <button
        type="button"
        :disabled="isDeleting"
        class="inline-flex min-h-11 flex-1 items-center justify-center rounded-control border border-danger/30 px-4 text-sm font-bold text-danger hover:bg-danger/5 disabled:opacity-60"
        @click="openDeleteConfirm"
      >
        게시물 삭제
      </button>
    </div>

    <p
      v-if="actionError"
      role="alert"
      class="mt-3 rounded-control bg-danger/10 px-3 py-2 text-sm text-danger"
    >
      {{ actionError }}
    </p>

    <ConfirmModal
      v-if="authorMeta.canManage"
      :open="deleteModalOpen"
      title="게시물을 삭제할까요?"
      description="피드와 프로필에서 사라지지만 채팅에 공유된 장소는 유지돼요."
      :confirm-label="isDeleting ? '삭제 중…' : '삭제'"
      cancel-label="취소"
      tone="danger"
      @update:open="handleDeleteModalOpenChange"
      @confirm="handleConfirmDelete"
    />
  </article>
</template>
