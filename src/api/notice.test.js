import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import api from './axios.js'
import {
  createNotice,
  deleteNotice,
  fetchNoticeDetail,
  fetchNotices,
  updateNotice,
} from './notice.js'

const originalAdapter = api.defaults.adapter
let calls

beforeEach(() => {
  calls = []
  api.defaults.adapter = async (config) => {
    calls.push(config)
    return {
      config,
      status: 200,
      data: {
        success: true,
        data: { ok: true, method: config.method, url: config.url },
      },
    }
  }
})

afterEach(() => {
  api.defaults.adapter = originalAdapter
})

test('공지 목록·상세 조회 API는 페이징 파라미터와 경로 인코딩·AbortSignal을 전달한다', async () => {
  const controller = new AbortController()
  const listData = await fetchNotices({ page: 2, size: 10, signal: controller.signal })
  assert.equal(calls[0].method, 'get')
  assert.equal(calls[0].url, '/notices')
  assert.deepEqual(calls[0].params, { page: 2, size: 10 })
  assert.equal(calls[0].signal, controller.signal)
  assert.equal(listData.ok, true)

  const detailData = await fetchNoticeDetail('12', { signal: controller.signal })
  assert.equal(calls[1].method, 'get')
  assert.equal(calls[1].url, '/notices/12')
  assert.equal(calls[1].signal, controller.signal)
  assert.equal(detailData.ok, true)
})

test('공지 작성·수정·삭제 API는 명세의 HTTP 메서드와 본문을 사용한다', async () => {
  const created = await createNotice({ title: '점검 안내', content: '새벽 2시 점검' })
  assert.equal(calls[0].method, 'post')
  assert.equal(calls[0].url, '/notices')
  assert.deepEqual(JSON.parse(calls[0].data), { title: '점검 안내', content: '새벽 2시 점검' })
  assert.equal(created.ok, true)

  const updated = await updateNotice(12, { title: '수정 제목', content: '수정 본문' })
  assert.equal(calls[1].method, 'patch')
  assert.equal(calls[1].url, '/notices/12')
  assert.deepEqual(JSON.parse(calls[1].data), { title: '수정 제목', content: '수정 본문' })
  assert.equal(updated.ok, true)

  const deleted = await deleteNotice(12)
  assert.equal(calls[2].method, 'delete')
  assert.equal(calls[2].url, '/notices/12')
  assert.equal(deleted, undefined)
})
