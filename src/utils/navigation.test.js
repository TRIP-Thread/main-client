import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageMotion, placeOrigin } from './navigation.js'

test('장소 상세에서 피드와 유효한 게시물 출처만 피드 메뉴로 복귀한다', () => {
  assert.equal(placeOrigin({ from: 'feed' }).backTo, '/')
  const post = placeOrigin({ from: 'post', postId: '17' })
  assert.equal(post.backTo, '/posts/17')
  assert.equal(post.activeNav, 'feed')
  for (const postId of [undefined, '0', '-1', '../my', ['17']]) {
    assert.equal(placeOrigin({ from: 'post', postId }).backTo, '/places')
  }
  assert.equal(placeOrigin({ from: 'shared-places', tripId: '7' }).activeNav, 'place')
  assert.equal(placeOrigin({}).backTo, '/places')
})

test('탭, 상세 진입, 헤더와 브라우저 복귀를 구분하고 검색 필터 변경은 제외한다', () => {
  const feed = { name: 'home', path: '/', meta: {} }
  const places = { name: 'places', path: '/places', meta: {} }
  const detail = { name: 'place-detail', path: '/places/1', meta: { backTo: '/' } }
  assert.equal(pageMotion(places, feed, false), 'page-tab')
  assert.equal(pageMotion(detail, feed, false), 'page-forward')
  assert.equal(pageMotion(feed, detail, false), 'page-back')
  assert.equal(pageMotion(places, detail, true), 'page-back')
  assert.equal(pageMotion({ ...places, query: { keyword: '서울' } }, places, false), '')
  assert.equal(pageMotion({ ...detail, meta: { layout: 'bare' } }, feed, false), 'page-fade')
})
