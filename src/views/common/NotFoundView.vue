<template>
  <section class="flex min-h-[55dvh] flex-col items-center justify-center text-center">
    <p class="text-caption font-bold tracking-widest text-brand">404</p>
    <h2 class="mt-4 text-title font-bold">페이지를 찾을 수 없어요</h2>
    <p class="mt-3 text-body text-muted">주소를 확인하거나 피드로 돌아가 주세요.</p>
    <RouterLink
      to="/"
      class="mt-8 rounded-control bg-brand px-6 py-3 font-semibold text-white hover:bg-brand-hover"
    >
      피드로 돌아가기
    </RouterLink>
  </section>
</template>
