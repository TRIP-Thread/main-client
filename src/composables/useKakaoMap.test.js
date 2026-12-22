import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadKakaoMapsSdk } from './useKakaoMap.js'

test('SDK 초기화에 콜백이 오지 않으면 시간이 초과되고 다시 로드할 수 있다', async (t) => {
  let script
  let removed = false
  let timerId = 0
  const timers = new Map()
  const callbacks = []
  globalThis.window = {
    setTimeout(callback, delay) {
      assert.equal(delay, 10_000)
      timers.set(++timerId, callback)
      return timerId
    },
    clearTimeout(id) {
      timers.delete(id)
    },
  }
  globalThis.document = {
    querySelector: () => null,
    createElement: () => ({
      dataset: {},
      remove() {
        removed = true
      },
    }),
    head: {
      appendChild(element) {
        script = element
      },
    },
  }
  t.after(() => {
    delete globalThis.window
    delete globalThis.document
  })

  const first = loadKakaoMapsSdk('test-key')
  const maps = { load: (callback) => callbacks.push(callback) }
  window.kakao = { maps }
  script.onload()
  assert.equal(callbacks.length, 1)
  assert.equal(loadKakaoMapsSdk('test-key'), first)

  assert.equal(timers.size, 1)
  timers.get(timerId)()
  await assert.rejects(first, /초과/)
  assert.equal(removed, true)

  const retry = loadKakaoMapsSdk('test-key')
  assert.notEqual(retry, first)
  assert.equal(timers.size, 1)
  assert.equal(callbacks.length, 2)
  maps.LatLng = class {}
  callbacks[0]()
  await Promise.resolve()
  assert.equal(timers.size, 1)
  callbacks[1]()
  assert.equal(await retry, maps)
  assert.equal(timers.size, 0)
})
