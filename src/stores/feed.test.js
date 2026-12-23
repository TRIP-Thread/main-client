import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { createPinia, setActivePinia } from 'pinia'
import api from '../api/axios.js'
import { useAuthStore } from './auth.js'
import { useFeedStore } from './feed.js'

beforeEach(() => setActivePinia(createPinia()))

function page(ids, hasNext = true) {
  return { data: { data: { items: ids.map((postId) => ({ postId })), hasNext } } }
}

test('피드 재조회 중에는 이전 목록을 유지하고 성공 후 첫 페이지로 교체한다', async (t) => {
  const feed = useFeedStore()
  const request = Promise.withResolvers()
  const get = t.mock.method(api, 'get', () => request.promise)
  feed.posts = [{ postId: 1 }]
  feed.nextPage = 2
  feed.scrollY = 2200
  feed.slideIndexes[1] = 1
  const loading = feed.loadFeed({ reset: true })
  await feed.loadFeed({ reset: true })
  assert.equal(get.mock.callCount(), 1)
  assert.deepEqual(get.mock.calls[0].arguments[1].params, { page: 0, size: 20 })
  assert.equal(feed.posts[0].postId, 1)
  request.resolve(page([3, 2]))
  await loading
  assert.equal(feed.scrollY, 0)
  assert.equal(feed.nextPage, 1)
  assert.deepEqual(feed.slideIndexes, {})
  assert.deepEqual(
    feed.posts.map((item) => item.postId),
    [3, 2]
  )
})

test('재조회 실패 뒤에도 사진, 수정 결과와 더 보기 페이지가 남는다', async (t) => {
  const feed = useFeedStore()
  const responses = [page([1, 2]), page([2, 3]), null, page([4], false)]
  const get = t.mock.method(api, 'get', async () => {
    const response = responses.shift()
    if (!response) throw new Error('offline')
    return response
  })
  await feed.loadFeed({ reset: true })
  await feed.loadFeed()
  feed.slideIndexes[3] = 2
  feed.updatePost('3', { liked: true, content: '수정' })
  await feed.loadFeed({ reset: true })
  assert.ok(feed.errorMessage)
  assert.equal(feed.nextPage, 2)
  assert.equal(feed.slideIndexes[3], 2)
  await feed.loadFeed()
  assert.equal(get.mock.calls[3].arguments[1].params.page, 2)
  assert.deepEqual(feed.posts[2], { postId: 3, liked: true, content: '수정' })
  assert.equal(feed.posts.length, 4)
  assert.equal(feed.hasNext, false)
})

test('세션과 계정 변경 시 이전 목록과 늦게 도착한 응답이 남지 않는다', async (t) => {
  const auth = useAuthStore()
  const feed = useFeedStore()
  auth.setUser({ userId: 1 })
  feed.posts = [{ postId: 1 }]
  feed.slideIndexes[1] = 2
  feed.scrollY = 120
  auth.setUser({ userId: 1, nickname: '변경' })
  assert.equal(feed.scrollY, 120)
  auth.setUser({ userId: 2 })
  assert.equal(feed.scrollY, 0)
  assert.deepEqual(feed.slideIndexes, {})
  assert.deepEqual(feed.posts, [])
  const request = Promise.withResolvers()
  t.mock.method(api, 'get', () => request.promise)
  const loading = feed.loadFeed({ reset: true })
  auth.clearSession()
  request.resolve(page([3]))
  await loading
  assert.deepEqual(feed.posts, [])
  assert.equal(feed.nextPage, 0)
  assert.equal(feed.isLoading, false)
})
