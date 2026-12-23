import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTripShareController } from './tripShareController.js'

test('저장 중 중복 요청과 여행방 변경을 차단하고 실패 후 같은 방에 재시도한다', async (t) => {
  const pending = Promise.withResolvers()
  const shareMessage = t.mock.fn(async () => ({ messageId: 10 }))
  shareMessage.mock.mockImplementationOnce(() => pending.promise)
  const controller = createTripShareController({ shareChatMessage: shareMessage })
  const trip = { tripId: 17, title: '제주 여행' }
  const target = { type: 'PLACE_SHARE', placeId: 7 }
  controller.selectTrip(trip)

  const first = controller.submit(target)
  controller.selectTrip({ tripId: 21 })
  assert.equal(await controller.submit(target), undefined)
  assert.equal(shareMessage.mock.callCount(), 1)
  assert.equal(controller.selectedTrip.value, trip)

  pending.reject(new Error('request timed out'))
  assert.equal(await first, undefined)
  assert.equal(controller.outcomeUnknown.value, true)
  assert.match(controller.shareError.value, /공유 여부를 확인/)
  assert.equal(shareMessage.mock.callCount(), 1)

  assert.equal(await controller.submit(target), trip)
  assert.equal(shareMessage.mock.callCount(), 2)
  for (const call of shareMessage.mock.calls) {
    assert.deepEqual(call.arguments.slice(0, 2), [17, target])
  }
})

test('닫힌 공유 창의 응답으로 성공을 반영하지 않는다', async () => {
  const pending = Promise.withResolvers()
  let signal
  const controller = createTripShareController({
    shareChatMessage: (_tripId, _target, options) => {
      signal = options.signal
      return pending.promise
    },
  })
  controller.selectTrip({ tripId: 17 })
  const sending = controller.submit({ type: 'POST_SHARE', postId: 6 })
  controller.close()
  pending.resolve({ messageId: 12 })
  assert.equal(signal.aborted, true)
  assert.equal(await sending, undefined)
})
