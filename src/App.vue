<script setup>
import { RouterView } from 'vue-router'
import MainLayout from '@/layouts/MainLayout.vue'
</script>

<template>
  <RouterView v-slot="{ Component, route }">
    <component :is="Component" v-if="route.meta.layout === 'bare'" />
    <MainLayout
      v-else
      :title="route.meta.title || 'TRIP THREAD'"
      :active-nav="route.meta.activeNav || ''"
      :show-back="route.meta.showBack === true"
      :back-to="route.meta.backTo || '/'"
      :show-bottom-nav="route.meta.showBottomNav !== false"
      :brand="route.name === 'home'"
    >
      <component :is="Component" />
    </MainLayout>
  </RouterView>
</template>
