import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sealSession } from 'h3'
import type { H3Event } from 'h3'
import { getCourseCatalog } from '../../server/utils/course-catalog.ts'
import {
  MAX_SELECTED_COURSES,
  parseSelection,
  readStoredSelection,
} from '../../server/utils/course-selection.ts'
import type { CourseSelection } from '../../shared/utils/course-selection.ts'
import type { Course } from '../../shared/utils/courses.ts'
import { getAcademicYear } from '../../shared/utils/schedule.ts'

const course = (syllabusNumber: string, fields: Partial<Course>): Course => ({
  syllabusNumber,
  code: null,
  name: syllabusNumber,
  teacher: null,
  term: null,
  weekdaysDay: [],
  weekdaysNight: [],
  periodsDay: null,
  periodsNight: null,
  sessions: null,
  notionUrl: null,
  moodleUrl: null,
  introVideoUrl: null,
  academicYear: 2026,
  ...fields,
})
const day: Partial<Course> = { weekdaysDay: ['fri'], periodsDay: { first: 3, last: 4 } }
const night: Partial<Course> = { weekdaysNight: ['fri'], periodsNight: { first: 6, last: 7 } }

const catalog = [
  course('1001', { ...day, ...night }),
  course('1002', day),
  course('1003', night),
  course('1004', {}),
]
const item = (syllabusNumber: string, track: CourseSelection['track']) => ({
  syllabusNumber,
  track,
})
const parse = (body: unknown, stored: CourseSelection[] = []) =>
  parseSelection(body, catalog, stored)

test('a track must be one the course offers, and null only for a course without days', () => {
  for (const valid of [
    item('1001', 'day'),
    item('1001', 'night'),
    item('1002', 'day'),
    item('1003', 'night'),
    item('1004', null),
  ]) {
    assert.deepEqual(parse([valid]), [valid])
  }
  for (const invalid of [
    item('1001', null),
    item('1002', 'night'),
    item('1002', null),
    item('1003', 'day'),
    item('1004', 'day'),
    item('9999', 'day'),
  ]) {
    assert.equal(parse([invalid]), null, JSON.stringify(invalid))
  }
})

test('malformed, duplicate and oversized selections are refused, an empty one is not', () => {
  assert.deepEqual(parse([]), [])
  for (const body of [null, undefined, 'x', {}, [null], [{}], [{ syllabusNumber: 1002 }]]) {
    assert.equal(parse(body), null, JSON.stringify(body))
  }
  assert.equal(parse([item('1002', 'day'), item('1002', 'day')]), null)

  const many = Array.from({ length: MAX_SELECTED_COURSES + 1 }, (_, i) =>
    item(String(2000 + i), 'day'),
  )
  assert.equal(parse(many, many), null)
  assert.equal(parse(many.slice(1), many)?.length, MAX_SELECTED_COURSES)
})

test('fields that are not part of the model are not stored', () => {
  assert.deepEqual(parse([{ ...item('1002', 'day'), note: 'private' }]), [item('1002', 'day')])
})

test('a stored course that left the catalog or changed its tracks does not block saving', () => {
  const stored = [item('9999', 'night'), item('1002', 'night')]

  assert.deepEqual(parse([...stored, item('1001', 'day')], stored), [
    ...stored,
    item('1001', 'day'),
  ])
  assert.equal(parse([item('9999', 'day')], stored), null, 'only unchanged entries are kept')
})

test('a selection is read only by its owner and only in its academic year', () => {
  const stored = { ownerId: 'a', academicYear: 2026, courses: [item('1002', 'day')] }

  assert.deepEqual(readStoredSelection(stored, 'a', 2026), stored.courses)
  assert.deepEqual(readStoredSelection(stored, 'b', 2026), [])
  assert.deepEqual(readStoredSelection(stored, 'a', 2027), [])
  for (const value of [undefined, null, {}, { ...stored, courses: 'x' }]) {
    assert.deepEqual(readStoredSelection(value, 'a', 2026), [])
  }
})

test('the academic year changes on April 1', () => {
  assert.equal(getAcademicYear('2027-01-02'), 2026)
  assert.equal(getAcademicYear('2027-03-31'), 2026)
  assert.equal(getAcademicYear('2027-04-01'), 2027)
})

test('the whole catalog and the largest selection fit into one cookie', async () => {
  const all = getCourseCatalog().flatMap(({ syllabusNumber }) =>
    syllabusNumber ? [item(syllabusNumber, 'night')] : [],
  )
  const largest = Array.from({ length: MAX_SELECTED_COURSES }, (_, i) =>
    item(String(1000 + i), 'night'),
  )
  assert.ok(all.length <= MAX_SELECTED_COURSES)

  for (const courses of [all, largest]) {
    const session = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      data: { ownerId: '1'.repeat(21), academicYear: 2026, courses },
    }
    const event = { context: { sessions: { test: session } } } as unknown as H3Event
    const sealed = await sealSession(event, { name: 'test', password: 'x'.repeat(32) })
    // Browsers allow 4096 bytes for the name, the value and the attributes together.
    assert.ok(sealed.length < 3800, `${courses.length} courses take ${sealed.length} bytes`)
  }
})
