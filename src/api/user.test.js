import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import api, { clearAccessTokenHeader, setAccessTokenHeader } from './axios.js'
import {
  checkNicknameAvailability,
  deleteMyProfileImage,
  fetchBookmarkedPlaces,
  fetchMyProfile,
  fetchUserPosts,
  fetchUserProfile,
  updateMyNickname,
  updateMyProfileImage,
  withdrawAccount,
} from './user.js'

const originalAdapter = api.defaults.adapter
let calls = []

beforeEach(() => {
  calls = []
  setAccessTokenHeader('test-token')
  api.defaults.adapter = async (config) => {
    calls.push(config)
    return { config, status: 200, data: { success: true, data: { ok: true } } }
  }
})

afterEach(() => {
  clearAccessTokenHeader()
  api.defaults.adapter = originalAdapter
})

test('프로필 조회·게시물·저장 장소 API는 명세 경로와 파라미터로 요청한다', async () => {
  await fetchMyProfile()
  await fetchUserProfile(42)
  await fetchUserPosts(42, { page: 2, size: 15 })
  await fetchBookmarkedPlaces({ page: 1, size: 10 })

  assert.deepEqual(
    calls.map((c) => [c.method, c.url, c.params]),
    [
      ['get', '/users/me', undefined],
      ['get', '/users/42', undefined],
      ['get', '/users/42/posts', { page: 2, size: 15 }],
      ['get', '/users/me/bookmarked-places', { page: 1, size: 10 }],
    ]
  )
  assert.ok(calls.every((c) => c.headers.Authorization === 'Bearer test-token'))
})

test('닉네임 중복 확인은 인증 헤더 없이 공개 경로로 요청한다', async () => {
  await checkNicknameAvailability('제주러버')
  assert.equal(calls.length, 1)
  assert.equal(calls[0].method, 'get')
  assert.equal(calls[0].url, '/auth/check-nickname')
  assert.deepEqual(calls[0].params, { nickname: '제주러버' })
  assert.equal(calls[0].headers.Authorization, undefined)
})

test('프로필 이미지 업로드는 FormData에 정확히 1개의 image 파트만 첨부한다', async () => {
  const file = new Blob(['image-bytes'], { type: 'image/webp' })
  await updateMyProfileImage(file)

  assert.equal(calls.length, 1)
  assert.equal(calls[0].method, 'patch')
  assert.equal(calls[0].url, '/users/me/profile-image')
  assert.ok(calls[0].data instanceof FormData)

  const entries = [...calls[0].data.entries()]
  assert.equal(entries.length, 1)
  assert.equal(entries[0][0], 'image')
})

test('닉네임 수정·프로필 사진 삭제·회원 탈퇴 API는 명세 메서드와 본문으로 요청한다', async () => {
  await updateMyNickname('새닉네임')
  await deleteMyProfileImage()
  await withdrawAccount('secret1234')

  assert.deepEqual(
    calls.map((c) => [c.method, c.url, c.data ? JSON.parse(c.data) : undefined]),
    [
      ['patch', '/users/me/nickname', { nickname: '새닉네임' }],
      ['delete', '/users/me/profile-image', undefined],
      ['post', '/users/me/withdraw', { currentPassword: 'secret1234' }],
    ]
  )
})
