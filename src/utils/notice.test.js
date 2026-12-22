import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  NOTICE_CONTENT_MAX_BYTES,
  NOTICE_TITLE_MAX_LENGTH,
  formatNoticeDate,
  formatNoticeDateTime,
  getNoticeErrorMessage,
  getNoticeTitleLength,
  isNoticeAdmin,
  isNoticeEdited,
  isNoticeForbiddenError,
  isNoticeNotFoundError,
  isValidNoticeId,
  mergeNoticeItems,
  normalizeNoticePayload,
  validateNoticeForm,
} from './notice.js'

test('공지 관리자 권한은 ADMIN 역할일 때만 허용한다', () => {
  assert.equal(isNoticeAdmin({ userId: 1, role: 'ADMIN' }), true)
  assert.equal(isNoticeAdmin({ userId: 2, role: 'USER' }), false)
  assert.equal(isNoticeAdmin({ userId: 3, role: 'admin' }), false)
  assert.equal(isNoticeAdmin({}), false)
  assert.equal(isNoticeAdmin(null), false)
  assert.equal(isNoticeAdmin(undefined), false)
})

test('공지 ID는 1 이상의 양의 정수 범위만 유효하게 판정한다', () => {
  assert.equal(isValidNoticeId('1'), true)
  assert.equal(isValidNoticeId(42), true)
  assert.equal(isValidNoticeId('9223372036854775807'), true)
  for (const invalid of [
    '',
    '0',
    '-1',
    '012',
    'abc',
    'new',
    '12.3',
    '9223372036854775808',
    '10000000000000000000',
    null,
    undefined,
  ]) {
    assert.equal(isValidNoticeId(invalid), false, String(invalid))
  }
})

test('공지 제목과 본문은 공백 전용 입력을 차단하고 200자 코드 포인트 경계를 검증한다', () => {
  assert.deepEqual(
    validateNoticeForm({ title: '점검 안내', content: '새벽 2시 점검 예정입니다.' }),
    {}
  )

  const blankErrors = validateNoticeForm({ title: ' \t\n ', content: '   \n  ' })
  assert.ok(blankErrors.title)
  assert.ok(blankErrors.content)

  const exactEmojiTitle = '📢'.repeat(NOTICE_TITLE_MAX_LENGTH)
  assert.equal(getNoticeTitleLength(`  ${exactEmojiTitle}  `), NOTICE_TITLE_MAX_LENGTH)
  assert.deepEqual(
    validateNoticeForm({ title: `  ${exactEmojiTitle}  `, content: '첫 줄\n둘째 줄' }),
    {}
  )

  const overEmojiTitle = '📢'.repeat(NOTICE_TITLE_MAX_LENGTH + 1)
  assert.ok(validateNoticeForm({ title: overEmojiTitle, content: '본문' }).title)

  assert.deepEqual(normalizeNoticePayload({ title: '  제목  ', content: '\n첫 줄\n둘째 줄  ' }), {
    title: '제목',
    content: '첫 줄\n둘째 줄',
  })
})

test('공지 본문은 MySQL TEXT 상한(65,535 UTF-8 바이트)을 초과하면 거부한다', () => {
  const maxAsciiContent = 'a'.repeat(NOTICE_CONTENT_MAX_BYTES)
  assert.deepEqual(validateNoticeForm({ title: '제목', content: maxAsciiContent }), {})

  const overAsciiContent = 'a'.repeat(NOTICE_CONTENT_MAX_BYTES + 1)
  assert.ok(validateNoticeForm({ title: '제목', content: overAsciiContent }).content)

  // 한글 1자는 UTF-8 기준 3바이트: 21,845자 = 65,535바이트, 21,846자 = 65,538바이트
  assert.deepEqual(validateNoticeForm({ title: '제목', content: '가'.repeat(21_845) }), {})
  assert.ok(validateNoticeForm({ title: '제목', content: '가'.repeat(21_846) }).content)
})

test('공지 날짜와 시각을 KST 기준으로 포맷하고 수정 여부를 판별한다', () => {
  assert.equal(formatNoticeDate('2026-12-11T09:00:00+09:00'), '2026.12.11')
  assert.equal(formatNoticeDateTime('2026-12-11T09:05:00+09:00'), '2026.12.11 09:05')
  // UTC 2026-12-11T16:30:00Z -> KST 2026-12-12 01:30
  assert.equal(formatNoticeDate('2026-12-11T16:30:00Z'), '2026.12.12')
  assert.equal(formatNoticeDateTime('2026-12-11T16:30:00Z'), '2026.12.12 01:30')
  assert.equal(formatNoticeDate('invalid'), '')
  assert.equal(formatNoticeDateTime(null), '')

  assert.equal(
    isNoticeEdited({
      createdAt: '2026-12-11T09:00:00+09:00',
      updatedAt: '2026-12-11T09:00:00+09:00',
    }),
    false
  )
  assert.equal(
    isNoticeEdited({
      createdAt: '2026-12-11T09:00:00+09:00',
      updatedAt: '2026-12-11T10:30:00+09:00',
    }),
    true
  )
  assert.equal(isNoticeEdited(null), false)
})

test('페이지 추가 조회 시 공지 ID 기준으로 중복 항목을 제거하고 순서를 유지한다', () => {
  const merged = mergeNoticeItems(
    [
      { noticeId: 10, title: '열 번째' },
      { noticeId: 9, title: '아홉 번째' },
    ],
    [
      { noticeId: 9, title: '중복 항목' },
      { noticeId: 8, title: '여덟 번째' },
    ]
  )
  assert.deepEqual(
    merged.map((item) => item.noticeId),
    [10, 9, 8]
  )
})

test('공지 전용 에러 코드와 상태 코드를 사용자 친화 메시지로 변환한다', () => {
  const notFound = { response: { status: 404, data: { code: 'NOTICE_NOT_FOUND' } } }
  const forbidden = { response: { status: 403, data: { code: 'COMMON_FORBIDDEN' } } }
  const unauthorized = { response: { status: 401, data: { code: 'COMMON_UNAUTHORIZED' } } }

  assert.equal(isNoticeNotFoundError(notFound), true)
  assert.equal(isNoticeForbiddenError(forbidden), true)
  assert.match(getNoticeErrorMessage(notFound), /찾을 수 없어요/)
  assert.match(getNoticeErrorMessage(forbidden), /관리자만/)
  assert.match(getNoticeErrorMessage(unauthorized), /로그인/)
  assert.equal(getNoticeErrorMessage(new Error('unknown'), '기본 오류'), '기본 오류')
})
