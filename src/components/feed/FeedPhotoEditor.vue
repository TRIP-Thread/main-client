<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import AppIcon from '@/components/common/AppIcon.vue'
import ConfirmModal from '@/components/common/ConfirmModal.vue'
import FeedImageCarousel from '@/components/feed/FeedImageCarousel.vue'
import PlaceSearchPicker from '@/components/place/PlaceSearchPicker.vue'
import {
  buildPostImageParts,
  canDecodePostPhotos,
  getPhotoSelectionError,
  MAX_POST_IMAGES,
  movePostPhoto,
  POST_IMAGE_ACCEPT,
  removePostPhoto,
} from '@/utils/feed-post-form'

const { disabled } = defineProps({ disabled: { type: Boolean, default: false } })
const emit = defineEmits(['change'])

const placeMode = ref('SINGLE')
const commonPlace = ref(null)
const photos = ref([])
const selectedIndex = ref(0)
const fileInput = ref(null)
const addPhotoButton = ref(null)
const pickerOpen = ref(false)
const deleteOpen = ref(false)
const fileError = ref('')
const isCheckingFiles = ref(false)

let nextPhotoId = 0
let replacePhotoId = null
let pendingPhotos = null

const activePhoto = computed(() => photos.value[selectedIndex.value])
const activePlace = computed(() =>
  placeMode.value === 'SINGLE' ? commonPlace.value : activePhoto.value?.place
)
const previewImages = computed(() =>
  photos.value.map((photo) => ({ postImageId: photo.id, imageUrl: photo.previewUrl }))
)
const missingPlaces = computed(() => photos.value.filter((photo) => !photo.place).length)

function chooseFiles(photoId = null) {
  replacePhotoId = photoId
  fileInput.value.multiple = photoId === null
  fileInput.value.click()
}

async function handleFiles(event) {
  const files = Array.from(event.target.files)
  event.target.value = ''
  if (!files.length || disabled || isCheckingFiles.value) return

  const replacing = replacePhotoId !== null
  const replaceIndex = photos.value.findIndex((photo) => photo.id === replacePhotoId)
  if (replacing && (replaceIndex < 0 || files.length !== 1)) return

  fileError.value = getPhotoSelectionError(files, photos.value.length - Number(replacing))
  if (fileError.value) return

  const additions = files.map((file) => ({
    id: ++nextPhotoId,
    file,
    previewUrl: URL.createObjectURL(file),
    place: null,
  }))
  pendingPhotos = additions
  isCheckingFiles.value = true
  const decoded = await canDecodePostPhotos(additions)
  if (pendingPhotos !== additions) return
  pendingPhotos = null
  isCheckingFiles.value = false
  if (!decoded) {
    for (const photo of additions) URL.revokeObjectURL(photo.previewUrl)
    fileError.value = '열 수 없는 사진이 포함되어 있어요. 파일을 확인해 주세요.'
    return
  }
  if (replacing) {
    const [previous] = photos.value.splice(replaceIndex, 1, additions[0])
    URL.revokeObjectURL(previous.previewUrl)
    selectedIndex.value = replaceIndex
  } else {
    if (!photos.value.length) selectedIndex.value = 0
    photos.value.push(...additions)
  }
}

async function removePhoto() {
  const photo = activePhoto.value
  deleteOpen.value = false
  if (!photo) return

  const remaining = removePostPhoto(photos.value, selectedIndex.value, commonPlace.value)
  photos.value = remaining.photos
  URL.revokeObjectURL(photo.previewUrl)
  selectedIndex.value = remaining.selectedIndex
  commonPlace.value = remaining.commonPlace
  fileError.value = ''
  if (!photos.value.length) {
    await nextTick()
    addPhotoButton.value?.focus()
  }
}

function movePhoto(offset) {
  const reordered = movePostPhoto(photos.value, selectedIndex.value, offset)
  if (reordered === photos.value) return
  photos.value = reordered
  selectedIndex.value += offset
}

function selectPlace(place) {
  if (placeMode.value === 'SINGLE') commonPlace.value = place
  else if (activePhoto.value) activePhoto.value.place = place
}

watch(
  () =>
    isCheckingFiles.value
      ? null
      : buildPostImageParts(photos.value, placeMode.value, commonPlace.value),
  (parts) => emit('change', parts),
  { immediate: true }
)

onBeforeUnmount(() => {
  for (const photo of pendingPhotos ?? []) URL.revokeObjectURL(photo.previewUrl)
  pendingPhotos = null
  for (const photo of photos.value) URL.revokeObjectURL(photo.previewUrl)
})
</script>

<template>
  <fieldset :disabled="disabled || isCheckingFiles" class="min-w-0 space-y-3">
    <legend class="sr-only">사진과 장소</legend>
    <fieldset class="min-w-0">
      <legend class="sr-only">장소 연결 방식</legend>
      <div class="grid grid-cols-2 gap-1 rounded-control bg-canvas p-1">
        <label
          v-for="[mode, label] in [
            ['SINGLE', '공통 장소'],
            ['MULTI', '사진별 장소'],
          ]"
          :key="mode"
          class="cursor-pointer"
        >
          <input
            v-model="placeMode"
            :value="mode"
            type="radio"
            name="place-mode"
            class="peer sr-only"
          />
          <span
            class="flex min-h-11 items-center justify-center rounded-control text-sm font-bold text-muted peer-checked:bg-surface peer-checked:text-brand peer-checked:shadow-sm peer-focus-visible:outline-2 peer-focus-visible:outline-brand"
          >
            {{ label }}
          </span>
        </label>
      </div>
    </fieldset>

    <input ref="fileInput" type="file" :accept="POST_IMAGE_ACCEPT" hidden @change="handleFiles" />
    <button
      v-if="!photos.length"
      ref="addPhotoButton"
      type="button"
      class="flex min-h-44 w-full flex-col items-center justify-center gap-2 rounded-control border border-dashed border-border bg-canvas text-sm font-bold text-brand hover:bg-brand-soft"
      @click="chooseFiles()"
    >
      <AppIcon name="photo" class="size-7" />
      사진 추가
    </button>

    <template v-else>
      <FeedImageCarousel
        v-model:selected-index="selectedIndex"
        :images="previewImages"
        :show-pagination="false"
        local-previews
        post-label="첨부"
      />
      <div class="flex gap-1 rounded-control bg-brand-soft text-brand">
        <button
          type="button"
          class="flex min-h-12 min-w-0 flex-1 items-center gap-2 rounded-control px-3 py-2 text-left text-sm font-bold hover:bg-canvas"
          @click="pickerOpen = true"
        >
          <AppIcon name="pin" class="size-5 shrink-0" />
          <span class="min-w-0 flex-1 break-words">
            {{ placeMode === 'SINGLE' ? '모든 사진' : `사진 ${selectedIndex + 1}` }} ·
            {{ activePlace?.name || '장소 선택' }}
          </span>
          <AppIcon name="chevron" class="size-4 shrink-0" />
        </button>
        <button
          v-if="activePlace"
          type="button"
          aria-label="장소 연결 해제"
          class="inline-flex min-h-12 w-12 shrink-0 items-center justify-center rounded-control hover:bg-canvas"
          @click="selectPlace(null)"
        >
          <AppIcon name="close" class="size-5" />
        </button>
      </div>
      <p
        v-if="placeMode === 'MULTI' && missingPlaces"
        role="status"
        class="text-caption text-muted"
      >
        장소를 선택해야 하는 사진 {{ missingPlaces }}장
      </p>

      <div class="flex gap-2 overflow-x-auto p-1" role="group" aria-label="사진 미리보기 선택">
        <button
          v-for="(photo, index) in photos"
          :key="photo.id"
          type="button"
          :aria-label="`사진 ${index + 1} 선택`"
          :aria-current="index === selectedIndex ? 'true' : undefined"
          class="relative size-12 shrink-0 overflow-hidden rounded-control bg-canvas sm:size-14"
          :class="index === selectedIndex ? 'ring-2 ring-brand ring-offset-1' : ''"
          @click="selectedIndex = index"
        >
          <img :src="photo.previewUrl" alt="" class="size-full object-cover" />
          <span
            v-if="placeMode === 'MULTI' && !photo.place"
            class="absolute right-0.5 bottom-0.5 rounded bg-surface px-1 text-[0.625rem] font-bold text-muted"
            >미연결</span
          >
        </button>
        <button
          v-if="photos.length < MAX_POST_IMAGES"
          type="button"
          aria-label="사진 추가"
          class="flex size-12 shrink-0 items-center justify-center rounded-control border border-dashed border-border bg-canvas text-brand hover:bg-brand-soft sm:size-14"
          @click="chooseFiles()"
        >
          <AppIcon name="plus" class="size-5" />
        </button>
      </div>
      <div class="flex flex-wrap gap-2" role="group" aria-label="현재 사진 관리">
        <button
          type="button"
          :disabled="selectedIndex === 0"
          class="photo-action"
          @click="movePhoto(-1)"
        >
          앞으로 이동
        </button>
        <button
          type="button"
          :disabled="selectedIndex === photos.length - 1"
          class="photo-action"
          @click="movePhoto(1)"
        >
          뒤로 이동
        </button>
        <button type="button" class="photo-action" @click="chooseFiles(activePhoto.id)">
          사진 바꾸기
        </button>
        <button type="button" class="photo-action text-danger" @click="deleteOpen = true">
          사진 삭제
        </button>
      </div>
    </template>

    <p class="text-caption text-muted">
      사진 {{ photos.length }} / {{ MAX_POST_IMAGES }}장 · JPG, JPEG, PNG, WEBP · 장당 최대 5MB
    </p>
    <p v-if="fileError" role="alert" class="text-sm text-danger">{{ fileError }}</p>
    <p v-if="isCheckingFiles" role="status" class="text-sm text-muted">사진을 확인하는 중이에요.</p>
  </fieldset>
  <Teleport to="body">
    <PlaceSearchPicker
      v-model:open="pickerOpen"
      :subtitle="
        placeMode === 'SINGLE'
          ? '모든 사진에 연결할 장소를 선택하세요.'
          : '현재 사진에 연결할 장소를 선택하세요.'
      "
      :selected-place-id="activePlace?.placeId ?? null"
      @select="selectPlace"
    />
    <ConfirmModal
      v-model:open="deleteOpen"
      title="현재 사진을 삭제할까요?"
      description="이 사진에 연결한 장소 정보도 함께 제거됩니다."
      confirm-label="삭제"
      tone="danger"
      @confirm="removePhoto"
    />
  </Teleport>
</template>

<style scoped>
@reference '@/assets/main.css';

.photo-action {
  @apply min-h-11 rounded-control border border-border px-2.5 text-sm font-semibold hover:bg-canvas disabled:opacity-50;
}
</style>
