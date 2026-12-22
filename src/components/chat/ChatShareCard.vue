<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { fetchPostDetail } from '@/api/feed'
import ChatPlaceCard from './ChatPlaceCard.vue'
import ChatShareImage from './ChatShareImage.vue'
import { uniqueChatPlaces } from '@/utils/chat-share'
import { getFeedErrorMessage, isFeedPostNotFound } from '@/utils/feed'

const props = defineProps({
  message: { type: Object, required: true },
  own: { type: Boolean, default: false },
  tripId: { type: String, required: true },
  registrations: { type: Map, default: null },
})
const emit = defineEmits(['plan-action'])
const router = useRouter()
const places = computed(() => uniqueChatPlaces(props.message.places || []))
const unavailable = ref(false)
const postError = ref('')
const isOpening = ref(false)
const request = new AbortController()

async function openPost() {
  const postId = props.message.post?.postId
  if (!postId || isOpening.value || unavailable.value) return
  isOpening.value = true
  postError.value = ''
  try {
    // Keep the card and its place references visible if the original was deleted since delivery.
    await fetchPostDetail(postId, { signal: request.signal })
    if (!request.signal.aborted) await router.push({ name: 'post-detail', params: { postId } })
  } catch (error) {
    if (request.signal.aborted) return
    if (isFeedPostNotFound(error)) unavailable.value = true
    else postError.value = getFeedErrorMessage(error, '게시물을 열지 못했어요. 다시 시도해 주세요.')
  } finally {
    if (!request.signal.aborted) isOpening.value = false
  }
}

onBeforeUnmount(() => request.abort())
</script>

<template>
  <div
    class="mt-1 w-full min-w-0 rounded-control border border-border p-3"
    :class="own ? 'bg-brand-soft' : 'bg-surface'"
  >
    <p class="text-caption font-semibold text-muted">
      {{ message.type === 'POST_SHARE' ? '게시물 공유' : '장소 공유' }}
    </p>
    <div v-if="message.type === 'POST_SHARE'" class="mt-2 border-b border-border pb-3">
      <p v-if="message.post?.deleted || unavailable" class="text-body text-muted">
        삭제된 게시물이에요. 공유된 장소는 계속 확인할 수 있어요.
      </p>
      <template v-else-if="message.post">
        <ChatShareImage :src="message.post.thumbnailUrl" class="aspect-video w-full" />
        <p class="mt-2 text-sm font-semibold [overflow-wrap:anywhere]">
          {{ message.post.authorNickname }}
        </p>
        <p class="mt-1 line-clamp-3 text-body whitespace-pre-wrap [overflow-wrap:anywhere]">
          {{ message.post.contentPreview }}
        </p>
        <button
          v-if="message.post.postId"
          type="button"
          :disabled="isOpening"
          class="mt-1 min-h-11 text-sm font-bold text-brand hover:underline disabled:opacity-50"
          @click="openPost"
        >
          {{ isOpening ? '게시물 확인 중…' : '원본 게시물 보기' }}
        </button>
        <p v-if="postError" role="alert" class="text-sm text-danger">{{ postError }}</p>
      </template>
      <p v-else class="text-body text-muted">게시물 정보를 불러올 수 없어요.</p>
    </div>
    <p
      v-if="message.type === 'POST_SHARE' && places.length"
      class="mt-3 text-caption font-semibold text-muted"
    >
      공유된 장소 {{ places.length }}곳
    </p>
    <ul v-if="places.length" class="mt-2 space-y-2" aria-label="공유된 장소">
      <li v-for="place in places" :key="place.placeId">
        <ChatPlaceCard
          :place="place"
          :trip-id="tripId"
          :registrations="registrations"
          @plan-action="emit('plan-action', $event)"
        />
      </li>
    </ul>
    <p v-else class="mt-2 text-sm text-muted">표시할 장소 정보가 없어요.</p>
  </div>
</template>
