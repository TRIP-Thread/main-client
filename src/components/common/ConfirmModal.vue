<script setup>
import { ref, useId, watchPostEffect } from 'vue'

const props = defineProps({
  open: { type: Boolean, required: true },
  title: { type: String, required: true },
  description: { type: String, default: '' },
  confirmLabel: { type: String, default: '확인' },
  cancelLabel: { type: String, default: '취소' },
  tone: {
    type: String,
    default: 'brand',
    validator: (value) => ['brand', 'danger'].includes(value),
  },
  loading: { type: Boolean, default: false },
})
const emit = defineEmits(['confirm', 'cancel', 'update:open'])
const dialog = ref(null)
const id = useId()
const submitted = ref(false)

watchPostEffect(() => {
  if (!dialog.value) return
  if (props.open) dialog.value.showModal()
  else dialog.value.close()
  if (!props.open || !props.loading) submitted.value = false
})

function cancel() {
  if (props.loading) return
  emit('cancel')
  emit('update:open', false)
}

function confirm() {
  if (props.loading || submitted.value) return
  submitted.value = true
  emit('confirm')
}
</script>

<template>
  <dialog
    ref="dialog"
    role="dialog"
    aria-modal="true"
    :aria-labelledby="id"
    :aria-describedby="description ? id + '-description' : undefined"
    :aria-busy="loading"
    class="m-auto w-[calc(100%-2rem)] max-w-sm rounded-card bg-surface text-ink backdrop:bg-ink/45"
    @cancel.prevent="cancel"
    @click.self="cancel"
  >
    <div class="p-6">
      <h2 :id="id" class="text-heading font-bold">{{ title }}</h2>
      <p v-if="description" :id="id + '-description'" class="mt-2 text-body text-muted">
        {{ description }}
      </p>
      <div class="mt-6 flex gap-3 text-body font-bold">
        <button
          type="button"
          autofocus
          :disabled="loading"
          class="min-h-12 flex-1 rounded-control bg-canvas px-3 disabled:opacity-60"
          @click="cancel"
        >
          {{ cancelLabel }}
        </button>
        <button
          type="button"
          :disabled="loading || submitted"
          class="min-h-12 flex-1 rounded-control px-3 text-white disabled:opacity-60"
          :class="tone === 'danger' ? 'bg-danger' : 'bg-brand hover:bg-brand-hover'"
          @click="confirm"
        >
          {{ loading ? '처리 중…' : confirmLabel }}
        </button>
      </div>
    </div>
  </dialog>
</template>
