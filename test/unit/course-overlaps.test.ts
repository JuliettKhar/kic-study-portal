import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getCourseCatalog } from '../../server/utils/course-catalog.ts'
import { checkOverlaps } from '../../shared/utils/course-overlaps.ts'
import type { CourseSelection, CourseTrack } from '../../shared/utils/course-selection.ts'

// The real catalog: a yearly update that changes these days has to change the examples too.
const catalog = getCourseCatalog()

function select(code: string, track: CourseTrack | null): CourseSelection {
  const number = catalog.find((course) => course.code === code)?.syllabusNumber
  assert.ok(number, `${code} is in the catalog`)
  return { syllabusNumber: number, track }
}

function find(...selection: CourseSelection[]) {
  return checkOverlaps(selection, catalog).overlaps.map(({ courses, term, weekdays, periods }) => [
    courses.map(({ code }) => code).join(' '),
    term,
    weekdays.join(' '),
    `${periods.first}-${periods.last}`,
  ])
}

test('courses at the same time overlap, with the days and periods they share', () => {
  assert.deepEqual(find(select('F50', 'night'), select('T11', 'night')), [
    ['F50 T11', '春1期', 'tue', '6-7'],
  ])
  assert.deepEqual(find(select('M22', 'day'), select('M41', 'day')), [
    ['M22 M41', '春2期', 'fri', '3-4'],
  ])
  assert.deepEqual(find(select('G13', 'night'), select('T11', 'night')), [
    ['G13 T11', '春1期', 'mon tue', '6-7'],
  ])
})

test('sharing only some of the periods is an overlap', () => {
  const expected = ['秋1期', 'fri', '6-6']
  assert.deepEqual(find(select('G11', 'night'), select('M42', 'night')), [['G11 M42', ...expected]])
  assert.deepEqual(find(select('M42', 'night'), select('G11', 'night')), [['M42 G11', ...expected]])
})

test('every pair is named when three courses overlap', () => {
  assert.deepEqual(
    find(select('F50', 'night'), select('G13', 'night'), select('T11', 'night')).map(
      ([pair]) => pair,
    ),
    ['F50 G13', 'F50 T11', 'G13 T11'],
  )
})

test('adjacent periods, other terms, days and tracks do not overlap', () => {
  // 春1期, Saturday: periods 1-2 and 3-4.
  assert.deepEqual(find(select('F10', 'day'), select('F80', 'day')), [])
  // Saturday, periods 1-2: 春1期 and 春2期.
  assert.deepEqual(find(select('F10', 'day'), select('F20', 'day')), [])
  // 秋1期, day: Tuesday and Friday.
  assert.deepEqual(find(select('G21', 'day'), select('G11', 'day')), [])
  // 秋1期, Friday: day and night.
  assert.deepEqual(find(select('G11', 'day'), select('M42', 'night')), [])
})

test('switching to the other track changes the result', () => {
  assert.equal(find(select('M22', 'day'), select('M41', 'day')).length, 1)
  assert.equal(find(select('M22', 'night'), select('M41', 'day')).length, 0)
})

test('a course with one track is checked whatever track was saved', () => {
  assert.equal(find(select('F50', 'night'), select('T11', null)).length, 1)
})

test('courses without a known timetable are unchecked, not free of overlaps', () => {
  const unknown = { syllabusNumber: '9999', track: 'day' } as const
  const noTrack = select('M42', null)
  const selection = [select('G91', null), select('S51', null), unknown, noTrack]

  assert.deepEqual(checkOverlaps([...selection, select('G11', 'night')], catalog), {
    overlaps: [],
    unchecked: selection.map(({ syllabusNumber }) => syllabusNumber),
  })
})
