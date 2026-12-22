import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  MAX_NICKNAME_LENGTH,
  MAX_PROFILE_IMAGE_BYTES,
  formatFileSize,
  formatPlaceMeta,
  getPlaceCategoryLabel,
  getPostThumbnailUrl,
  getUserErrorMessage,
  isUserNotFoundError,
  isValidUserId,
  validateNickname,
  validateProfileImageFile,
} from './userProfile.js'

test('닉네임은 공백을 제외하고 1~50자 범위로 검증한다', () => {
  assert.equal(validateNickname('제주러버'), '')
  assert.equal(validateNickname('지민의 여행'), '')
  assert.equal(validateNickname(`  ${'가'.repeat(MAX_NICKNAME_LENGTH)}  `), '')

  assert.ok(validateNickname(''))
  assert.ok(validateNickname('   \t\n '))
  assert.ok(validateNickname(null))
  assert.ok(validateNickname(undefined))
  assert.ok(validateNickname('가'.repeat(MAX_NICKNAME_LENGTH + 1)))
})

test('프로필 이미지는 허용 형식(jpg, jpeg, png, webp)과 5MB 이하만 허용한다', () => {
  const validFiles = [
    { name: 'avatar.jpg', type: 'image/jpeg', size: 1024 },
    { name: 'avatar.JPEG', type: 'image/jpeg; charset=binary', size: MAX_PROFILE_IMAGE_BYTES },
    { name: 'photo.png', type: 'image/png', size: 512_000 },
    { name: 'profile.webp', type: 'image/webp', size: 1 },
  ]
  for (const file of validFiles) {
    assert.equal(validateProfileImageFile(file), '', file.name)
  }

  assert.ok(validateProfileImageFile(null))
  assert.ok(validateProfileImageFile({ name: 'empty.jpg', type: 'image/jpeg', size: 0 }))
  assert.ok(
    validateProfileImageFile({
      name: 'too-large.png',
      type: 'image/png',
      size: MAX_PROFILE_IMAGE_BYTES + 1,
    })
  )
  assert.ok(validateProfileImageFile({ name: 'anim.gif', type: 'image/gif', size: 1024 }))
  assert.ok(validateProfileImageFile({ name: 'vector.svg', type: 'image/svg+xml', size: 1024 }))
  assert.ok(
    validateProfileImageFile({ name: 'fake.jpg', type: 'application/octet-stream', size: 1024 })
  )
  assert.ok(validateProfileImageFile({ name: 'no-mime.png', type: '', size: 1024 }))
  assert.ok(validateProfileImageFile({ name: 'noextension', type: 'image/jpeg', size: 1024 }))
  assert.ok(validateProfileImageFile({ name: '.jpg', type: 'image/jpeg', size: 1024 }))
  assert.ok(validateProfileImageFile({ name: 'trailing.', type: 'image/jpeg', size: 1024 }))
})

test('장소 카테고리 코드를 한글 라벨로 변환하고 지역 메타를 조합한다', () => {
  assert.equal(getPlaceCategoryLabel('ATTRACTION'), '관광지')
  assert.equal(getPlaceCategoryLabel('CAFE'), '카페')
  assert.equal(getPlaceCategoryLabel('RESTAURANT'), '음식점')
  assert.equal(getPlaceCategoryLabel('UNKNOWN'), '')
  assert.equal(getPlaceCategoryLabel(null), '')

  assert.equal(
    formatPlaceMeta('ATTRACTION', '제주특별자치도 제주시'),
    '관광지 · 제주특별자치도 제주시'
  )
  assert.equal(formatPlaceMeta('CAFE', ''), '카페')
  assert.equal(formatPlaceMeta('UNKNOWN', '부산광역시'), '부산광역시')
  assert.equal(formatPlaceMeta(null, ''), '')
})

test('사용자 및 파일 오류 코드를 안내 문구와 404 여부로 매핑한다', () => {
  const notFound = { response: { status: 404, data: { code: 'USER_NOT_FOUND' } } }
  assert.equal(isUserNotFoundError(notFound), true)
  assert.match(getUserErrorMessage(notFound), /탈퇴했거나 존재하지 않는 사용자/)

  assert.equal(isUserNotFoundError({ response: { status: 404, data: {} } }), true)
  assert.equal(isUserNotFoundError({ response: { status: 500, data: {} } }), false)

  assert.match(
    getUserErrorMessage({ response: { data: { code: 'USER_NICKNAME_ALREADY_EXISTS' } } }),
    /이미 사용 중인 닉네임/
  )
  assert.match(
    getUserErrorMessage({ response: { data: { code: 'USER_INVALID_CURRENT_PASSWORD' } } }),
    /현재 비밀번호/
  )
  assert.match(getUserErrorMessage({ response: { data: { code: 'FILE_EMPTY' } } }), /비어/)
  assert.match(getUserErrorMessage({ response: { data: { code: 'FILE_INVALID_TYPE' } } }), /WEBP/)
  assert.match(getUserErrorMessage({ response: { data: { code: 'FILE_SIZE_EXCEEDED' } } }), /5MB/)
  assert.match(getUserErrorMessage({ response: { data: { code: 'FILE_STORAGE_FAILED' } } }), /저장/)
  assert.match(getUserErrorMessage({ code: 'ERR_NETWORK' }), /네트워크/)
  assert.equal(getUserErrorMessage(new Error('unexpected'), '기본 오류'), '기본 오류')
})

test('사용자 ID, 게시물 대표 썸네일, 파일 크기를 안전하게 처리한다', () => {
  assert.equal(isValidUserId('101'), true)
  assert.equal(isValidUserId(1), true)
  for (const invalid of ['0', '-5', 'abc', '12a', '', null, undefined]) {
    assert.equal(isValidUserId(invalid), false, String(invalid))
  }

  assert.equal(
    getPostThumbnailUrl({
      images: [
        { sortOrder: 2, imageUrl: '/uploads/posts/second.webp' },
        { sortOrder: 1, imageUrl: '/uploads/posts/first.webp' },
      ],
    }),
    '/uploads/posts/first.webp'
  )
  assert.equal(
    getPostThumbnailUrl({ images: [{ sortOrder: 1, imageUrl: 'https://cdn.example/a.jpg' }] }),
    'https://cdn.example/a.jpg'
  )
  assert.equal(
    getPostThumbnailUrl({ images: [{ sortOrder: 1, imageUrl: 'javascript:alert(1)' }] }),
    ''
  )
  assert.equal(getPostThumbnailUrl({ images: [] }), '')

  assert.equal(formatFileSize(512), '512B')
  assert.equal(formatFileSize(1536), '2KB')
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.0MB')
  assert.equal(formatFileSize(-1), '')
})
