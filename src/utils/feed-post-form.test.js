import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildPostImageParts,
  canDecodePostPhotos,
  getPhotoSelectionError,
  getPostContentError,
  getPostUploadError,
  MAX_POST_IMAGE_BYTES,
  movePostPhoto,
  removePostPhoto,
} from './feed-post-form.js'

test('본문은 공백을 제외한 입력이 필요하고 1,000 코드 포인트까지 허용한다', () => {
  assert.ok(getPostContentError('\t \n'))
  assert.equal(getPostContentError('🌊'.repeat(1000)), '')
  assert.ok(getPostContentError('🌊'.repeat(1001)))
})

test('사진은 기존 첨부를 합해 5장까지, 허용한 형식과 장당 크기만 받는다', () => {
  const file = { name: 'sea.JPEG', type: 'image/jpeg', size: MAX_POST_IMAGE_BYTES }
  assert.equal(getPhotoSelectionError([file], 4), '')
  assert.match(getPhotoSelectionError([file], 5), /최대 5장/)
  assert.match(getPhotoSelectionError(Array(6).fill(file), 0), /최대 5장/)
  assert.match(getPhotoSelectionError([{ ...file, size: MAX_POST_IMAGE_BYTES + 1 }], 0), /5MB/)
  assert.match(getPhotoSelectionError([{ ...file, size: 0 }], 0), /비어 있는/)
  assert.match(getPhotoSelectionError([{ ...file, name: 'sea.gif' }], 0), /WEBP/)
  assert.match(getPhotoSelectionError([{ ...file, type: 'image/gif' }], 0), /WEBP/)
})

test('사진 재정렬과 삭제 뒤 실제 파일과 사진별 장소의 순서가 일치한다', () => {
  const photos = [
    { file: 'first', place: { placeId: 11 } },
    { file: 'second', place: { placeId: 22 } },
    { file: 'third', place: { placeId: 33 } },
  ]
  const reordered = movePostPhoto(photos, 1, -1)
  assert.deepEqual(buildPostImageParts(reordered, 'MULTI'), {
    images: ['second', 'first', 'third'],
    placeMode: 'MULTI',
    placeIds: [22, 11, 33],
  })
  const { photos: remaining } = removePostPhoto(reordered, 1, null)
  assert.deepEqual(buildPostImageParts(remaining, 'MULTI').placeIds, [22, 33])
  assert.equal(movePostPhoto(remaining, 0, -1), remaining)
  assert.equal(movePostPhoto(remaining, 1, 1), remaining)
})

test('선택한 사진이 삭제되면 현재 위치를 보정하고 마지막 사진에서 공통 장소를 지운다', () => {
  const photo = { file: 'first' }
  const commonPlace = { placeId: 55 }
  const remaining = removePostPhoto([photo, { file: 'last' }], 1, commonPlace)
  assert.deepEqual(remaining, { photos: [photo], selectedIndex: 0, commonPlace })

  const empty = removePostPhoto(remaining.photos, remaining.selectedIndex, remaining.commonPlace)
  assert.deepEqual(empty, { photos: [], selectedIndex: 0, commonPlace: null })
  assert.equal(buildPostImageParts([{ file: 'new' }], 'SINGLE', empty.commonPlace), null)
})

test('사진 형식과 별도로 실제 브라우저 디코딩 성공 여부를 확인한다', async (t) => {
  globalThis.Image = class {
    async decode() {
      if (this.src === 'blob:corrupt') throw new Error('decode failed')
    }
  }
  t.after(() => {
    delete globalThis.Image
  })

  assert.equal(await canDecodePostPhotos([{ previewUrl: 'blob:valid' }]), true)
  assert.equal(await canDecodePostPhotos([{ previewUrl: 'blob:corrupt' }]), false)
})

test('현재 모드에 필요한 장소 값만 사용하고 미연결 또는 빈 사진 목록은 막는다', () => {
  const photos = [
    { file: 'first', place: { placeId: 11 } },
    { file: 'new', place: null },
  ]
  const common = { placeId: 55 }
  assert.equal(buildPostImageParts([], 'SINGLE', common), null)
  assert.equal(buildPostImageParts(photos, 'SINGLE'), null)
  assert.equal(buildPostImageParts(photos, 'MULTI', common), null)
  assert.deepEqual(buildPostImageParts(photos, 'SINGLE', common).placeIds, [55])
  photos[1].place = { placeId: 11 }
  assert.deepEqual(buildPostImageParts(photos, 'MULTI', common).placeIds, [11, 11])
  assert.equal(buildPostImageParts(photos, 'MULTI_UNKNOWN', common), null)
})

test('작성 중 사라진 장소의 404를 게시물 조회 오류와 구분한다', () => {
  const error = { response: { status: 404, data: { code: 'PLACE_NOT_FOUND' } } }
  assert.match(getPostUploadError(error), /장소를 다시 선택/)
  assert.match(getPostUploadError({ request: {}, code: 'ECONNABORTED' }), /등록 여부/)
})
