<script setup>
import { computed } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import { formatNoticeDate, isNoticeEdited } from '@/utils/notice'

const props = defineProps({
  notice: {
    type: Object,
    required: true,
  },
})

const createdDate = computed(() => formatNoticeDate(props.notice.createdAt))
const edited = computed(() => isNoticeEdited(props.notice))
</script>

<template>
  <li>
    <RouterLink
      :to="{ name: 'notice-detail', params: { noticeId: notice.noticeId } }"
      class="group flex min-h-[4.5rem] items-center gap-3.5 px-4 py-4 transition-colors hover:bg-brand-soft/60 sm:px-5"
    >
      <span
        class="grid size-10 shrink-0 place-items-center rounded-control bg-brand-soft text-brand"
        aria-hidden="true"
      >
        <AppIcon name="bell" class="size-5" />
      </span>
      <div class="min-w-0 flex-1">
        <h3 class="line-clamp-2 text-body font-bold text-ink group-hover:text-brand">
          {{ notice.title }}
        </h3>
        <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-caption text-muted">
          <time v-if="createdDate" :datetime="notice.createdAt">{{ createdDate }}</time>
          <span v-if="createdDate && notice.authorNickname" aria-hidden="true">·</span>
          <span v-if="notice.authorNickname">{{ notice.authorNickname }}</span>
          <span
            v-if="edited"
            class="rounded-md bg-canvas px-1.5 py-0.5 text-[0.6875rem] font-semibold text-muted"
          >
            수정됨
          </span>
        </p>
      </div>
      <AppIcon
        name="chevron"
        class="size-5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand"
      />
    </RouterLink>
  </li>
</template>
