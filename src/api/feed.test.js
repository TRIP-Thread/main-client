import assert from 'node:assert/strict'
import { test } from 'node:test'
import api from './axios.js'
import {
  createPost,
  deletePost,
  fetchFeedPosts,
  fetchPostDetail,
  likePost,
  updatePost,
} from './feed.js'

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

test('작성은 사진 순서대로 반복 파일 파트와 JSON 파트를 전송한다', async (t) => {
  const response = { postId: 42 }
  const post = t.mock.method(api, 'post', async () => ({ data: { data: response } }))
  const front = new File(['A'], 'front.png', { type: 'image/png' })
  const back = new File(['B'], 'back.webp', { type: 'image/webp' })
  const { signal } = new AbortController()
  const request = { content: '여행 기록', placeMode: 'MULTI', placeIds: [12, 25] }

  assert.equal(await createPost({ images: [back, front], ...request }, { signal }), response)
  const [url, form, config] = post.mock.calls[0].arguments
  assert.equal(url, '/posts')
  assert.deepEqual(config, { signal, timeout: 60_000 })
  assert.deepEqual([...form.keys()], ['images', 'images', 'request'])
  assert.deepEqual(form.getAll('images'), [back, front])
  assert.equal(form.get('request').type, 'application/json')
  assert.deepEqual(JSON.parse(await form.get('request').text()), request)
})

test('작성 시 사진 태그와 별개로 코스의 ID와 버전만 JSON에 포함한다', async (t) => {
  const post = t.mock.method(api, 'post', async () => ({ data: { data: { postId: 1 } } }))
  const request = { content: '여행', placeMode: 'SINGLE', placeIds: [12] }
  await createPost({
    ...request,
    images: [new File(['A'], 'front.png')],
    course: {
      tripId: 8,
      title: '여행방',
      expectedVersion: 3,
      days: [{ dayNumber: 2, places: [{ placeId: 42, name: '카페' }] }],
    },
  })
  const form = post.mock.calls[0].arguments[1]
  assert.deepEqual(JSON.parse(await form.get('request').text()), {
    ...request,
    course: { tripId: 8, expectedVersion: 3, days: [{ dayNumber: 2, placeIds: [42] }] },
  })
})

test('수정은 본문만 PATCH하고 완료된 뒤 같은 게시물 상세를 조회한다', async (t) => {
  const { signal } = new AbortController()
  const pending = Promise.withResolvers()
  const patch = t.mock.method(api, 'patch', () => pending.promise)
  const get = t.mock.method(api, 'get', async () => ({ data: { data: { content: '수정 본문' } } }))

  const saved = updatePost(
    42,
    { content: '수정 본문', placeIds: [99], images: [], course: null },
    { signal }
  )
  const detail = fetchPostDetail('42')
  assert.equal(get.mock.callCount(), 0)
  assert.deepEqual(patch.mock.calls[0].arguments, [
    '/posts/42',
    { content: '수정 본문' },
    { signal },
  ])

  const response = { content: '수정 본문' }
  pending.resolve({ data: { data: response } })
  assert.equal(await saved, response)
  assert.deepEqual(await detail, response)
})
