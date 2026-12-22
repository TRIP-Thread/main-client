<script setup>
import { ref } from 'vue'
import AppHeader from '@/components/common/AppHeader.vue'
import AppIcon from '@/components/common/AppIcon.vue'

const message = ref('')
const swatches = [
  { label: 'Brand', value: '#087E78', color: 'bg-brand' },
  { label: 'Soft', value: '#E8F5F2', color: 'bg-brand-soft' },
  { label: 'Canvas', value: '#F3F5F5', color: 'bg-canvas' },
  { label: 'Ink', value: '#192B2C', color: 'bg-ink' },
]
</script>

<template>
  <div class="space-y-8">
    <section class="rounded-card bg-brand-soft p-6 sm:p-8">
      <p class="text-caption font-bold tracking-widest text-brand">TRIP THREAD / FOUNDATIONS</p>
      <h2 class="mt-3 text-title font-bold">함께 만드는 여행의 시작</h2>
      <p class="mt-3 max-w-lg text-body leading-relaxed text-muted">
        여행을 발견하고 함께 계획하는 공간.<br />화면이 달라져도 같은 경험으로 이어집니다.
      </p>
      <RouterLink
        to="/layout-preview/detail"
        class="mt-6 inline-flex min-h-12 items-center gap-3 rounded-control bg-brand px-5 font-semibold text-white hover:bg-brand-hover"
      >
        상세 레이아웃 확인
        <AppIcon name="arrow" class="size-5" />
      </RouterLink>
    </section>
    <section aria-labelledby="colors-title">
      <h2 id="colors-title" class="text-heading font-bold">색상</h2>
      <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div
          v-for="swatch in swatches"
          :key="swatch.label"
          class="overflow-hidden rounded-card border border-border"
        >
          <div class="h-20" :class="swatch.color" />
          <div class="p-3">
            <p class="text-sm font-semibold">{{ swatch.label }}</p>
            <p class="mt-1 text-caption text-muted">{{ swatch.value }}</p>
          </div>
        </div>
      </div>
    </section>
    <section aria-labelledby="type-title" class="rounded-card border border-border p-6">
      <h2 id="type-title" class="text-heading font-bold">Pretendard Variable</h2>
      <p class="mt-4 text-title font-bold">나의 다음 여행</p>
      <p class="mt-3 text-body text-muted">장소를 모으고, 이야기를 나누고, 함께 일정을 완성해요.</p>
      <p class="mt-3 text-caption text-muted">
        본문 15px · 보조 문구 12px · 기본 글자 크기 16px 기준
      </p>
    </section>
    <section aria-labelledby="header-title">
      <h2 id="header-title" class="text-heading font-bold">헤더 액션 영역</h2>
      <div class="mt-4 overflow-hidden rounded-card border border-border">
        <AppHeader title="여행방 정보" class="static">
          <template #actions>
            <button
              type="button"
              class="icon-button"
              aria-label="헤더 액션 예시 확인"
              @click="message = '헤더 액션이 동작합니다.'"
            >
              <AppIcon name="check" />
            </button>
          </template>
        </AppHeader>
        <p class="px-4 py-5 text-body text-muted" role="status">
          {{ message || '오른쪽 버튼으로 액션 슬롯을 확인해 보세요.' }}
        </p>
      </div>
    </section>
    <section class="rounded-card bg-canvas p-6">
      <h2 class="text-heading font-bold">화면 연결 확인</h2>
      <p class="mt-3 text-body text-muted">
        아래 링크와 하단 또는 좌측 메뉴로 화면을 이동할 수 있어요.
      </p>
      <div class="mt-5 flex flex-wrap gap-3 text-sm font-semibold text-brand">
        <RouterLink
          to="/dev/login"
          class="rounded-control border border-border bg-surface px-4 py-3 hover:bg-brand-soft"
          >테스트 로그인</RouterLink
        >
        <RouterLink
          to="/trips"
          class="rounded-control border border-border bg-surface px-4 py-3 hover:bg-brand-soft"
          >내 여행</RouterLink
        >
        <RouterLink
          to="/chats"
          class="rounded-control border border-border bg-surface px-4 py-3 hover:bg-brand-soft"
          >채팅</RouterLink
        >
        <RouterLink
          to="/dev/health"
          class="rounded-control border border-border bg-surface px-4 py-3 hover:bg-brand-soft"
          >백엔드 연결 확인</RouterLink
        >
      </div>
    </section>
  </div>
</template>
