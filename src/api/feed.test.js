import assert from 'node:assert/strict'
import { test } from 'node:test'
import api from './axios.js'
import { deletePost, fetchFeedPosts, fetchPostDetail, likePost } from './feed.js'

test('좋아요가 완료된 뒤 같은 게시물 상세 또는 피드 첫 페이지를 읽는다', async (t) => {
  const like = Promise.withResolvers()
  let liked = false
  const get = t.mock.method(api, 'get', async () => ({ data: { data: { liked } } }))
  t.mock.method(api, 'post', () => like.promise)

  const mutation = likePost(7)
  const detail = fetchPostDetail('7')
  const list = fetchFeedPosts()

  assert.equal(get.mock.callCount(), 0)
  await fetchPostDetail(8)
  assert.equal(get.mock.callCount(), 1)

  liked = true
  like.resolve({ data: { data: { liked } } })
  await mutation
  assert.equal((await detail).liked, true)
  assert.equal((await list).liked, true)
})

test('삭제가 완료된 뒤 목록을 새로 읽고 이탈한 조회는 보내지 않는다', async (t) => {
  const deletion = Promise.withResolvers()
  const get = t.mock.method(api, 'get', async () => ({ data: { data: { items: [] } } }))
  t.mock.method(api, 'delete', () => deletion.promise)
  const controller = new AbortController()

  const mutation = deletePost(7)
  const refresh = fetchFeedPosts()
  const abandoned = fetchFeedPosts({ signal: controller.signal })
  controller.abort()
  assert.equal(get.mock.callCount(), 0)

  deletion.resolve()
  await mutation
  await assert.rejects(abandoned, { name: 'AbortError' })
  assert.deepEqual(await refresh, { items: [] })
  assert.equal(get.mock.callCount(), 1)
})
