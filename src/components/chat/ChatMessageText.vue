<script setup>
import { computed, ref, watch } from 'vue'
import { collapseChatContent, isLongChatContent } from '@/utils/chat'

const props = defineProps({
  content: { type: String, required: true },
  messageId: { type: [Number, String], required: true },
  own: { type: Boolean, default: false },
})
const expanded = ref(false)
const isLong = computed(() => isLongChatContent(props.content))
watch(
  () => props.content,
  () => {
    expanded.value = false
  }
)
</script>

<template>
  <div
    class="mt-1 w-fit max-w-full rounded-control px-3 py-2 text-body"
    :class="own ? 'bg-brand-soft' : 'bg-surface'"
  >
    <p :id="`chat-text-${messageId}`" class="whitespace-pre-wrap">
      {{ expanded ? content : collapseChatContent(content) }}
    </p>
    <button
      v-if="isLong"
      type="button"
      :aria-expanded="expanded"
      :aria-controls="`chat-text-${messageId}`"
      class="mt-1 min-h-11 rounded-control text-sm font-semibold text-brand hover:underline"
      @click="expanded = !expanded"
    >
      {{ expanded ? '접기' : '더보기' }}
    </button>
  </div>
</template>
