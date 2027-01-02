import assert from 'node:assert/strict'
import { test } from 'node:test'
import { writeIcs } from '../../server/utils/ics.ts'

const event = {
  uid: 'made-up@example.com',
  start: new Date('2027-01-08T13:30:00+09:00'),
  end: new Date('2027-01-08T16:40:00+09:00'),
  summary: '見本',
}
const write = (fields: Partial<typeof event> & { description?: string } = {}) =>
  writeIcs([{ ...event, ...fields }], new Date('2027-01-02T03:04:05.678Z'))
/** What a reader does first: joins the continued lines. */
const unfold = (file: string) => file.replaceAll('\r\n ', '').split('\r\n')

test('a calendar with the required properties, CRLF after every line', () => {
  assert.equal(
    write(),
    [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//KIC Study Portal//Class Schedule//EN',
      'BEGIN:VEVENT',
      'UID:made-up@example.com',
      'DTSTAMP:20270102T030405Z',
      'DTSTART:20270108T043000Z',
      'DTEND:20270108T074000Z',
      'SUMMARY:見本',
      'END:VEVENT',
      'END:VCALENDAR',
      '',
    ].join('\r\n'),
  )
})

test('commas, semicolons, backslashes and line breaks are escaped', () => {
  const file = write({ summary: 'A, B; C\\D', description: 'one\r\ntwo\nthree\u0007' })
  assert.ok(unfold(file).includes('SUMMARY:A\\, B\\; C\\\\D'))
  assert.ok(unfold(file).includes('DESCRIPTION:one\\ntwo\\nthree'))
})

test('a text cannot add a line of its own', () => {
  const file = write({ summary: '見本\r\nEND:VEVENT\rBEGIN:VEVENT' })
  assert.equal(unfold(file).filter((line) => line === 'END:VEVENT').length, 1)
  assert.equal(file.replaceAll('\r\n', '').includes('\r'), false)
})

test('long lines are folded at 75 bytes without cutting a character', () => {
  for (const summary of ['長い科目名'.repeat(30), `a${'🎓'.repeat(40)}`, 'x'.repeat(300)]) {
    const file = write({ summary })
    for (const line of file.split('\r\n')) {
      assert.ok(Buffer.byteLength(line) <= 75, line)
      assert.equal(line.includes('\uFFFD'), false)
      // A lone half of a pair would not survive the way to bytes and back.
      assert.equal(Buffer.from(line).toString(), line)
    }
    assert.ok(unfold(file).includes(`SUMMARY:${summary}`))
  }
})
