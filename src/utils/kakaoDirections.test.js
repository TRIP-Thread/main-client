import assert from 'node:assert/strict'
import { test } from 'node:test'
import { kakaoDirectionsUrl } from './kakaoDirections.js'

const first = { name: '가시오름', latitude: '33.261', longitude: 126.25 }
const next = { name: '검은노루', latitude: 33.214, longitude: '126.296' }

test('목적지 링크는 이름과 위도, 경도만 지정한다', () => {
  const url = kakaoDirectionsUrl({ ...next, placeId: 244, tripId: 1 })
  assert.equal(decodeURI(url), 'https://map.kakao.com/link/to/검은노루,33.214,126.296')
})

test('구간 링크는 직전 장소에서 선택한 장소까지 순서대로 지정한다', () => {
  assert.equal(
    decodeURI(kakaoDirectionsUrl(next, first)),
    'https://map.kakao.com/link/from/가시오름,33.261,126.25/to/검은노루,33.214,126.296'
  )
})

test('장소명의 경로 구분자나 쿼리 문자는 링크 구조에 영향을 주지 않는다', () => {
  const url = new URL(kakaoDirectionsUrl({ ...first, name: '  카페 A/B, #1? & 100%  ' }))
  assert.equal(url.search, '')
  assert.equal(url.hash, '')
  assert.equal(url.pathname.split('/').length, 4)
  assert.deepEqual(decodeURIComponent(url.pathname.split('/').pop()).split(','), [
    '카페 A／B， #1? & 100%',
    '33.261',
    '126.25',
  ])
})

test('목적지나 명시한 출발지의 정보가 잘못됐을 때 다른 경로로 연결하지 않는다', () => {
  for (const invalid of [
    { ...first, name: ' ' },
    { ...first, latitude: null },
    { ...first, longitude: 181 },
    { ...first, latitude: 0, longitude: 0 },
  ]) {
    assert.equal(kakaoDirectionsUrl(invalid), null)
    assert.equal(kakaoDirectionsUrl(next, invalid), null)
  }
})
