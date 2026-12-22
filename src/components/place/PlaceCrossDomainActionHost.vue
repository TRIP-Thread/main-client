<script setup>
/**
 * 여행방 공유 모달 연결 어댑터 (PLACE-08)
 *
 * sharePayload: { type: 'PLACE_SHARE', placeId: number, label: string }
 */
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'

const props = defineProps({
  mode: {
    type: String,
    default: null,
    validator: (value) => value === null || value === 'share',
  },
  sharePayload: { type: Object, default: null },
})

const emit = defineEmits(['close', 'completed'])

const dialog = ref(null)
const titleId = useId()
const descriptionId = useId()

const isOpen = computed(() => props.mode !== null)

const modalContent = computed(() => {
  if (props.mode === 'share') {
    return {
      icon: 'share',
      title: '여행방 공유 모달 연결 준비 중',
      description:
        '여행방 공유 모달이 연결되면 참여 중인 여행방을 선택해 이 장소를 채팅방에 바로 공유할 수 있어요.',
      targetLabel: props.sharePayload?.label || '',
    }
  }

  return null
})

function handleClose() {
  emit('close')
}

watch(
  isOpen,
  async (open) => {
    await nextTick()
    if (!dialog.value) return
    if (open) {
      if (!dialog.value.open) {
        dialog.value.showModal()
      }
    } else if (dialog.value.open) {
      dialog.value.close()
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => {
  if (dialog.value?.open) {
    dialog.value.close()
  }
})
</script>

<template>
  <dialog
    ref="dialog"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="titleId"
    :aria-describedby="descriptionId"
    class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-card bg-surface text-ink backdrop:bg-ink/45"
    @cancel.prevent="handleClose"
    @click.self="handleClose"
  >
    <div v-if="modalContent" class="p-6">
      <div class="flex items-start justify-between gap-3">
        <span
          class="inline-flex size-11 items-center justify-center rounded-control bg-brand-soft text-brand"
          aria-hidden="true"
        >
          <AppIcon :name="modalContent.icon" class="size-5" />
        </span>
        <button
          type="button"
          class="icon-button -mt-2 -mr-2"
          aria-label="안내 창 닫기"
          @click="handleClose"
        >
          <AppIcon name="close" class="size-5" />
        </button>
      </div>

      <h2 :id="titleId" class="mt-4 text-heading font-bold text-ink">
        {{ modalContent.title }}
      </h2>
      <p :id="descriptionId" class="mt-2 text-body leading-relaxed text-muted">
        {{ modalContent.description }}
      </p>

      <div
        v-if="modalContent.targetLabel"
        class="mt-4 rounded-control bg-canvas px-3.5 py-3 text-sm"
      >
        <p class="font-bold text-ink">대상 장소 · {{ modalContent.targetLabel }}</p>
      </div>

      <button
        type="button"
        autofocus
        class="mt-6 min-h-12 w-full rounded-control bg-brand px-4 text-body font-bold text-white hover:bg-brand-hover"
        @click="handleClose"
      >
        확인
      </button>
    </div>
  </dialog>
</template>
