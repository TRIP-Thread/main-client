import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildPostSharePayload,
  canManagePost,
  clampSlideIndex,
  formatPlaceCategory,
  formatRelativeTime,
  getFeedAuthorPresentation,
  getFeedErrorMessage,
  getSlidePlace,
  isFeedPostNotFound,
  isValidPostId,
  mergeFeedPosts,
  sortFeedImages,
} from './feed.js'

test('sortFeedImages는 원본 배열을 변경하지 않고 sortOrder 오름차순으로 정렬한다', () => {
  const images = [
    {
      postImageId: 203,
      imageUrl: '/uploads/posts/3.webp',
      sortOrder: 3,
      place: { placeId: 30, name: '월정리 해변' },
    },
    {
      postImageId: 201,
      imageUrl: '/uploads/posts/1.webp',
      sortOrder: 1,
      place: { placeId: 12, name: '협재해수욕장' },
    },
    {
      postImageId: 204,
      imageUrl: '/uploads/posts/4.webp',
      sortOrder: null,
      place: { placeId: 40, name: '애월 카페' },
    },
    {
      postImageId: 202,
      imageUrl: '/uploads/posts/2.webp',
      sortOrder: 2,
      place: { placeId: 25, name: '한림 바다뷰 카페' },
    },
  ]

  const sorted = sortFeedImages(images)

  assert.deepEqual(
    sorted.map((item) => item.postImageId),
    [201, 202, 203, 204]
  )
  assert.deepEqual(
    images.map((item) => item.postImageId),
    [203, 201, 204, 202]
  )
  assert.deepEqual(sortFeedImages(null), [])
  assert.deepEqual(sortFeedImages([null, undefined]), [])
})

test('getSlidePlace는 정렬된 슬라이드 인덱스에 맞는 장소를 반환하고 경계·누락을 안전하게 처리한다', () => {
  const images = [
    {
      postImageId: 2,
      sortOrder: 2,
      place: {
        placeId: 25,
        name: '섭지코지',
        category: 'ATTRACTION',
        address: '제주특별자치도 서귀포시 성산읍 섭지코지로 107',
      },
    },
    {
      postImageId: 1,
      sortOrder: 1,
      place: { placeId: 12, name: '성산일출봉', category: 'ATTRACTION' },
    },
    {
      postImageId: 3,
      sortOrder: 3,
      place: { placeId: 31, name: '월정리 해변', category: 'CAFE' },
    },
  ]

  assert.equal(getSlidePlace(images, 0)?.name, '성산일출봉')
  assert.equal(getSlidePlace(images, 1)?.name, '섭지코지')
  assert.equal(getSlidePlace(images, 1)?.address, '제주특별자치도 서귀포시 성산읍 섭지코지로 107')
  assert.equal(getSlidePlace(images, 2)?.name, '월정리 해변')
  assert.equal(getSlidePlace(images, -1)?.name, '성산일출봉')
  assert.equal(getSlidePlace(images, 99)?.name, '월정리 해변')
  assert.equal(getSlidePlace([], 0), null)
  assert.equal(
    getSlidePlace([{ postImageId: 1, sortOrder: 1, place: { placeId: 1, name: '  ' } }], 0),
    null
  )
  assert.equal(clampSlideIndex(5, 3), 2)
  assert.equal(clampSlideIndex(-2, 3), 0)
  assert.equal(clampSlideIndex(1, 0), 0)
})

test('formatRelativeTime은 초·분·시간·일 경계값과 7일 이상 날짜 포맷을 반환한다', () => {
  const now = new Date('2026-12-22T12:00:00+09:00')

  assert.equal(formatRelativeTime('2026-12-22T11:59:01+09:00', now), '방금 전')
  assert.equal(formatRelativeTime('2026-12-22T12:05:00+09:00', now), '방금 전')
  assert.equal(formatRelativeTime('2026-12-22T11:59:00+09:00', now), '1분 전')
  assert.equal(formatRelativeTime('2026-12-22T11:00:01+09:00', now), '59분 전')
  assert.equal(formatRelativeTime('2026-12-22T11:00:00+09:00', now), '1시간 전')
  assert.equal(formatRelativeTime('2026-12-21T12:00:01+09:00', now), '23시간 전')
  assert.equal(formatRelativeTime('2026-12-21T12:00:00+09:00', now), '1일 전')
  assert.equal(formatRelativeTime('2026-12-16T12:00:00+09:00', now), '6일 전')
  assert.equal(formatRelativeTime('2026-12-15T12:00:00+09:00', now), '2026.12.15')
  assert.equal(formatRelativeTime('invalid-date', now), '')
  assert.equal(formatRelativeTime(null, now), '')
})

test('getFeedAuthorPresentation은 AI 생성 게시물과 일반 작성자 게시물을 정확히 구분한다', () => {
  const aiPost = {
    postId: 10,
    aiGenerated: true,
    author: null,
    mine: true,
  }
  const aiMeta = getFeedAuthorPresentation(aiPost)
  assert.equal(aiMeta.isAi, true)
  assert.equal(aiMeta.displayName, '트립스레드')
  assert.equal(aiMeta.subtitle, 'AI 장소 추천')
  assert.equal(aiMeta.badgeLabel, 'AI 생성')
  assert.equal(aiMeta.avatarText, 'T')
  assert.ok(aiMeta.noticeText.length > 0)
  assert.equal(aiMeta.profileTo, null)
  assert.equal(aiMeta.canManage, false)
  assert.equal(canManagePost(aiPost), false)

  const userPost = {
    postId: 55,
    aiGenerated: false,
    author: {
      userId: 101,
      nickname: '제주러버',
      profileImageUrl: '/uploads/profiles/a1b2c3.webp',
    },
    mine: true,
  }
  const userMeta = getFeedAuthorPresentation(userPost)
  assert.equal(userMeta.isAi, false)
  assert.equal(userMeta.displayName, '제주러버')
  assert.equal(userMeta.subtitle, '')
  assert.equal(userMeta.badgeLabel, '')
  assert.equal(userMeta.avatarText, '제')
  assert.equal(userMeta.profileTo, '/users/101')
  assert.equal(userMeta.canManage, true)
  assert.equal(canManagePost(userPost), true)

  const otherUserPost = { ...userPost, mine: false }
  assert.equal(canManagePost(otherUserPost), false)

  const emojiAuthorMeta = getFeedAuthorPresentation({
    postId: 56,
    aiGenerated: false,
    author: { userId: 0, nickname: '🏝️바다' },
    mine: false,
  })
  assert.equal(emojiAuthorMeta.avatarText, '🏝')
  assert.equal(emojiAuthorMeta.profileTo, null)
})

test('mergeFeedPosts·buildPostSharePayload·에러/ID 판별 유틸이 계약을 지킨다', () => {
  assert.deepEqual(
    mergeFeedPosts([{ postId: 3 }, { postId: 2 }], [{ postId: 2 }, { postId: 1 }]).map(
      (post) => post.postId
    ),
    [3, 2, 1]
  )

  assert.deepEqual(
    buildPostSharePayload({
      postId: 55,
      content: '협재에서 바다 보고 바로 근처 카페 다녀왔어요!\n두 번째 줄',
      images: [],
    }),
    {
      type: 'POST_SHARE',
      postId: 55,
      label: '협재에서 바다 보고 바로 근처 카페 다녀왔어요!',
    }
  )

  assert.deepEqual(
    buildPostSharePayload({
      postId: 56,
      content: '   ',
      images: [{ postImageId: 1, sortOrder: 1, place: { placeId: 12, name: '협재해수욕장' } }],
    }),
    {
      type: 'POST_SHARE',
      postId: 56,
      label: '협재해수욕장',
    }
  )

  assert.equal(isValidPostId('55'), true)
  assert.equal(isValidPostId('0'), false)
  assert.equal(isValidPostId('new'), false)

  assert.equal(formatPlaceCategory('ATTRACTION'), '관광지')
  assert.equal(formatPlaceCategory('CAFE'), '카페')
  assert.equal(formatPlaceCategory('RESTAURANT'), '음식점')
  assert.equal(formatPlaceCategory('UNKNOWN'), '')

  const notFoundError = {
    response: {
      status: 404,
      data: { code: 'FEED_POST_NOT_FOUND', message: '게시물을 찾을 수 없습니다.' },
    },
  }
  assert.equal(isFeedPostNotFound(notFoundError), true)
  assert.equal(getFeedErrorMessage(notFoundError), '존재하지 않거나 삭제된 게시물이에요.')

  const forbiddenError = {
    response: {
      status: 403,
      data: { code: 'FEED_FORBIDDEN', message: '본인이 작성한 게시물만 수정·삭제할 수 있습니다.' },
    },
  }
  assert.equal(
    getFeedErrorMessage(forbiddenError),
    '본인이 작성한 게시물만 수정하거나 삭제할 수 있어요.'
  )
})
