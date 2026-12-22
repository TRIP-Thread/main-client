<script setup>
import { ref, useId, watchPostEffect } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'

/**
 * 여행방 공유 모달(FEED-15, V5 13) 연결 어댑터.
 * 추후 공통 여행방 공유 모달 구현 완료 시 이 컴포넌트 내부만 교체해 연동한다.
 * target 계약: { type: 'POST_SHARE', postId: number | string, label: string }
 */
const props = defineProps({
  open: { type: Boolean, required: true },
  target: { type: Object, default: null },
})

const emit = defineEmits(['update:open', 'close', 'shared'])

const dialog = ref(null)
const titleId = useId()
const descId = useId()

watchPostEffect(() => {
  const el = dialog.value
  if (!el) return
  if (props.open) {
    if (!el.open) el.showModal()
  } else if (el.open) {
    el.close()
  }
})

function closeModal() {
  emit('update:open', false)
  emit('close')
}
</script>

<template>
  <dialog
    ref="dialog"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="titleId"
    :aria-describedby="descId"
    class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-card bg-surface text-ink backdrop:bg-ink/45"
    @cancel.prevent="closeModal"
    @click.self="closeModal"
  >
    <div class="p-6">
      <div class="flex items-center justify-between gap-2">
        <h2 :id="titleId" class="text-heading font-bold">여행방에 공유</h2>
        <button
          type="button"
          class="icon-button -mr-2 text-muted"
          aria-label="공유 안내 닫기"
          @click="closeModal"
        >
          <AppIcon name="close" class="size-5" />
        </button>
      </div>

      <div
        v-if="target?.label"
        class="mt-3 flex items-center gap-2 rounded-control bg-canvas px-3 py-2.5 text-sm text-ink"
      >
        <AppIcon name="share" class="size-4 shrink-0 text-brand" />
        <span class="min-w-0 truncate font-semibold">{{ target.label }}</span>
      </div>

      <div :id="descId" class="mt-4 rounded-control bg-brand-soft p-4">
        <p class="text-sm font-bold text-brand">여행방 공유 모달 연결 준비 중</p>
        <p class="mt-1.5 text-caption leading-relaxed text-ink">
          여행방 공유 기능이 연결되면 참여 중인 여행방을 선택해 이 게시물을 바로 공유할 수 있어요.
        </p>
      </div>

      <button
        type="button"
        autofocus
        class="mt-5 min-h-12 w-full rounded-control bg-brand px-4 text-body font-bold text-white hover:bg-brand-hover"
        @click="closeModal"
      >
        확인
      </button>
    </div>
  </dialog>
</template>
