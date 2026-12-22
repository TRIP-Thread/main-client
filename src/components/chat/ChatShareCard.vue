<script setup>
import { computed } from 'vue'
import ChatPlaceCard from './ChatPlaceCard.vue'
import ChatShareImage from './ChatShareImage.vue'
import { uniqueChatPlaces } from '@/utils/chat-share'

const props = defineProps({
  message: { type: Object, required: true },
  own: { type: Boolean, default: false },
  tripId: { type: String, required: true },
  registrations: { type: Map, default: null },
})
const emit = defineEmits(['plan-action'])
const places = computed(() => uniqueChatPlaces(props.message.places || []))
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
      <p v-if="message.post?.deleted" class="text-body text-muted">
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
