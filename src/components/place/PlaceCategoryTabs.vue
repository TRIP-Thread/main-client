<script setup>
import { PLACE_CATEGORY_TABS } from '@/utils/place'

defineProps({
  modelValue: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
  ariaLabel: { type: String, default: '장소 카테고리 필터' },
})

const emit = defineEmits(['update:modelValue'])

function selectCategory(value) {
  emit('update:modelValue', value)
}
</script>

<template>
  <div
    role="group"
    :aria-label="ariaLabel"
    class="grid grid-cols-4 gap-1 rounded-control bg-canvas p-1"
  >
    <button
      v-for="tab in PLACE_CATEGORY_TABS"
      :key="tab.value || 'ALL'"
      type="button"
      :aria-pressed="modelValue === tab.value"
      :disabled="disabled"
      class="min-h-10 rounded-[0.5625rem] border px-2 text-sm transition-colors disabled:opacity-60 sm:min-h-11"
      :class="
        modelValue === tab.value
          ? 'border-border bg-surface font-bold text-brand shadow-2xs'
          : 'border-transparent font-medium text-muted hover:text-ink'
      "
      @click="selectCategory(tab.value)"
    >
      <span class="block truncate">{{ tab.label }}</span>
    </button>
  </div>
</template>
