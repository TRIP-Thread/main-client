import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  PLACE_CATEGORY_TABS,
  buildPlacePostsQueryParams,
  buildPlaceQueryParams,
  formatPlaceMeta,
  getPlaceCategoryLabel,
  getPlaceErrorMessage,
  isValidPlaceCoordinates,
  isValidPlaceId,
  normalizePlaceCategory,
  parsePlaceCoordinates,
  parsePositiveIntParam,
  pickRelatedPostImage,
  toSelectedPlacePayload,
} from './place.js'

test('장소 쿼리 빌더는 전체 탭과 공백 검색어에서 category·keyword를 생략한다', () => {
  const defaultParams = buildPlaceQueryParams()
  assert.deepEqual(defaultParams, { page: 0, size: 20 })
  assert.equal(Object.hasOwn(defaultParams, 'category'), false)
  assert.equal(Object.hasOwn(defaultParams, 'keyword'), false)
  assert.equal(Object.hasOwn(defaultParams, 'region'), false)

  for (const allValue of ['', '   ', 'ALL', 'all', null, undefined, 'UNKNOWN']) {
    const params = buildPlaceQueryParams({
      keyword: '   \t\n  ',
      category: allValue,
      region: '  ',
    })
    assert.equal(params.category, undefined)
    assert.equal(Object.hasOwn(params, 'category'), false)
    assert.equal(Object.hasOwn(params, 'keyword'), false)
    assert.equal(Object.hasOwn(params, 'region'), false)
  }
})

test('장소 쿼리 빌더는 유효한 검색어·카테고리·지역과 페이지네이션 경계를 정규화한다', () => {
  assert.deepEqual(
    buildPlaceQueryParams({
      keyword: '  협재  ',
      category: 'attraction',
      region: ' 제주특별자치도 제주시 ',
      page: 2,
      size: 100,
    }),
    {
      keyword: '협재',
      category: 'ATTRACTION',
      region: '제주특별자치도 제주시',
      page: 2,
      size: 50,
    }
  )

  assert.deepEqual(buildPlaceQueryParams({ category: 'CAFE', page: -1, size: 0 }), {
    category: 'CAFE',
    page: 0,
    size: 20,
  })

  assert.deepEqual(buildPlacePostsQueryParams({ page: 1, size: 60 }), { page: 1, size: 50 })
  assert.deepEqual(buildPlacePostsQueryParams({ page: -3, size: -5 }), { page: 0, size: 20 })
})

test('장소 카테고리 4종 탭과 한글 라벨·메타 문자열을 일관되게 매핑한다', () => {
  assert.deepEqual(
    PLACE_CATEGORY_TABS.map(({ value, label }) => [value, label]),
    [
      ['', '전체'],
      ['ATTRACTION', '관광지'],
      ['CAFE', '카페'],
      ['RESTAURANT', '음식점'],
    ]
  )

  assert.equal(normalizePlaceCategory('cafe'), 'CAFE')
  assert.equal(normalizePlaceCategory(' RESTAURANT '), 'RESTAURANT')
  assert.equal(normalizePlaceCategory(''), undefined)
  assert.equal(normalizePlaceCategory('ALL'), undefined)
  assert.equal(normalizePlaceCategory('HOTEL'), undefined)

  assert.equal(getPlaceCategoryLabel('ATTRACTION'), '관광지')
  assert.equal(getPlaceCategoryLabel('CAFE'), '카페')
  assert.equal(getPlaceCategoryLabel('RESTAURANT'), '음식점')
  assert.equal(getPlaceCategoryLabel('INVALID'), '')
  assert.equal(getPlaceCategoryLabel(null, '기타'), '기타')

  assert.equal(
    formatPlaceMeta({ category: 'ATTRACTION', region: '제주특별자치도 서귀포시' }),
    '관광지 · 제주특별자치도 서귀포시'
  )
  assert.equal(formatPlaceMeta({ category: 'CAFE', region: '' }), '카페')
  assert.equal(formatPlaceMeta({ category: 'INVALID', region: '제주시' }), '제주시')
})

test('좌표 유효성 검증은 유효한 위경도를 파싱하고 잘못된 값과 (0, 0)을 거부한다', () => {
  assert.deepEqual(parsePlaceCoordinates(33.394285, 126.239724), {
    latitude: 33.394285,
    longitude: 126.239724,
  })
  assert.deepEqual(parsePlaceCoordinates('33.4580', '126.9425'), {
    latitude: 33.458,
    longitude: 126.9425,
  })
  assert.equal(isValidPlaceCoordinates(-90, 180), true)
  assert.equal(isValidPlaceCoordinates(90, -180), true)

  const invalidCases = [
    [null, 126.23],
    [33.39, undefined],
    ['', '126.23'],
    ['   ', '126.23'],
    ['abc', '126.23'],
    [NaN, 126.23],
    [Infinity, 126.23],
    [33.39, -Infinity],
    [true, 126.23],
    [90.0001, 126.23],
    [-90.0001, 126.23],
    [33.39, 180.0001],
    [33.39, -180.0001],
    [0, 0],
    ['0', '0'],
  ]
  for (const [lat, lng] of invalidCases) {
    assert.equal(isValidPlaceCoordinates(lat, lng), false, `expected invalid: ${lat}, ${lng}`)
    assert.equal(parsePlaceCoordinates(lat, lng), null)
  }
})

test('장소 ID·쿼리 숫자·선택 페이로드·관련 피드 썸네일·오류 안내를 정확히 처리한다', () => {
  assert.equal(isValidPlaceId(12), true)
  assert.equal(isValidPlaceId('42'), true)
  for (const bad of ['', '0', '-1', '12a', '1.5', null, undefined]) {
    assert.equal(isValidPlaceId(bad), false)
  }

  assert.equal(parsePositiveIntParam('17'), 17)
  assert.equal(parsePositiveIntParam(['17', '18']), 17)
  assert.equal(parsePositiveIntParam('0'), null)
  assert.equal(parsePositiveIntParam('abc'), null)
  assert.equal(parsePositiveIntParam(undefined), null)

  assert.deepEqual(
    toSelectedPlacePayload({
      placeId: 12,
      name: '협재해수욕장',
      category: 'ATTRACTION',
      region: '제주특별자치도 제주시',
      address: '제주특별자치도 제주시 한림읍 한림로 329-10',
      thumbnailUrl: 'https://images.example/hyeopjae.jpg',
      bookmarked: true,
    }),
    {
      placeId: 12,
      name: '협재해수욕장',
      category: 'ATTRACTION',
      region: '제주특별자치도 제주시',
      address: '제주특별자치도 제주시 한림읍 한림로 329-10',
      thumbnailUrl: 'https://images.example/hyeopjae.jpg',
    }
  )

  const post = {
    postId: 55,
    images: [
      { postImageId: 2, imageUrl: '/uploads/posts/2.webp', sortOrder: 2, place: { placeId: 12 } },
      { postImageId: 1, imageUrl: '/uploads/posts/1.webp', sortOrder: 1, place: { placeId: 25 } },
    ],
  }
  assert.equal(pickRelatedPostImage(post, 12)?.postImageId, 2)
  assert.equal(pickRelatedPostImage(post, 99)?.postImageId, 1)
  assert.equal(pickRelatedPostImage({ images: [] }, 12), null)

  assert.match(
    getPlaceErrorMessage({ response: { data: { code: 'PLACE_NOT_FOUND' } } }),
    /찾을 수 없어요/
  )
  assert.match(
    getPlaceErrorMessage({ response: { data: { code: 'PLACE_CATEGORY_INVALID' } } }),
    /카테고리/
  )
  assert.match(getPlaceErrorMessage({ code: 'ERR_NETWORK' }), /네트워크/)
})
