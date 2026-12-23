<template>
  <section>
    <p class="text-caption font-bold tracking-widest text-brand">DETAIL LAYOUT</p>
    <h2 class="mt-3 text-title font-bold">내용에 집중하는 화면</h2>
    <p class="mt-3 max-w-lg text-body leading-relaxed text-muted">
      상세 화면에서는 하단 탭을 숨기고 제목과 뒤로가기를 표시합니다. 데스크톱에서는 내 여행 메뉴의
      선택 상태가 유지됩니다.
    </p>
    <ol class="mt-8 space-y-4">
      <li v-for="item in 6" :key="item" class="rounded-card border border-border p-6">
        <h3 class="font-bold">콘텐츠 영역 {{ item }}</h3>
        <p class="mt-2 text-body text-muted">
          스크롤할 때 헤더가 유지되고 마지막 콘텐츠까지 확인할 수 있습니다.
        </p>
      </li>
    </ol>
    <RouterLink
      to="/layout-preview"
      class="mt-6 inline-flex rounded-control bg-brand px-5 py-3 font-semibold text-white hover:bg-brand-hover"
    >
      미리보기로 돌아가기
    </RouterLink>
  </section>
</template>
