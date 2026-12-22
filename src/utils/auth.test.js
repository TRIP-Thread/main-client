import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveAssetUrl } from './asset.js'
import { getErrorMessage, getFieldErrors, parseApiError } from './error.js'
import { loginLocation, safeRedirect } from './redirect.js'

test('업로드 경로와 외부 이미지 URL만 사용한다', () => {
  assert.equal(resolveAssetUrl('uploads/a.webp'), '/uploads/a.webp')
  assert.equal(resolveAssetUrl('/uploads/b.webp'), '/uploads/b.webp')
  assert.equal(resolveAssetUrl('https://images.example/a?b'), 'https://images.example/a?b')
  assert.equal(resolveAssetUrl('http://images.example/a'), 'http://images.example/a')
  for (const invalid of [null, undefined, '', '//external.example', 'javascript:alert(1)']) {
    assert.equal(resolveAssetUrl(invalid), '')
  }
})

test('공통 오류의 필드 사유와 상세 정보, 사용자 안내를 분리한다', () => {
  const data = {
    code: 'COMMON_INVALID_INPUT',
    message: '입력값 오류',
    errors: [{ field: 'email', reason: '이메일 형식 오류' }],
    details: { currentVersion: 5 },
  }
  const error = { response: { data } }
  assert.deepEqual(parseApiError(error), data)
  assert.deepEqual(getFieldErrors(error), { email: '이메일 형식 오류' })
  assert.match(getErrorMessage(error), /입력/)
  assert.match(getErrorMessage({ code: 'ERR_NETWORK' }), /네트워크/)
  assert.match(getErrorMessage({ code: 'ECONNABORTED' }), /시간/)
  assert.equal(getErrorMessage(new Error('internal'), '재시도'), '재시도')
  assert.deepEqual(getFieldErrors({ response: { data: { errors: [null] } } }), {})
})

test('내부 경로의 쿼리와 해시는 보존하고 외부 경로와 로그인 순환은 막는다', () => {
  const fullPath = '/trips/42?invite=1&name=%ED%95%9C#detail'
  assert.equal(safeRedirect(fullPath), fullPath)
  assert.deepEqual(loginLocation({ fullPath }, true).query, { redirect: fullPath, expired: '1' })
  for (const invalid of [
    undefined,
    ['/my'],
    'https://outside.example',
    '//outside.example',
    '/\\outside.example',
    'javascript:alert(1)',
    '/%2fexample.com',
    '/%5cexample.com',
    '/%0A/example.com',
    '/a/..//outside.example',
    '/login?redirect=/my',
    '/LOGIN/',
    '/%6cogin',
    '/%',
  ])
    assert.equal(safeRedirect(invalid), '/', String(invalid))
})
