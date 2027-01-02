import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  filterCourses,
  getOnlyTrack,
  getTimetable,
  getTracks,
  isSameSelection,
  listCourses,
} from '../../shared/utils/course-selection.ts'
import type { CourseFilter } from '../../shared/utils/course-selection.ts'
import type { Course } from '../../shared/utils/courses.ts'
import { getCourseCatalog } from '../../server/utils/course-catalog.ts'

// Made-up courses, so that the yearly catalog update does not break the tests of the logic.
const base = {
  teacher: '山田',
  sessions: 15,
  notionUrl: null,
  moodleUrl: null,
  introVideoUrl: null,
  academicYear: 2026,
}
const noDay = { weekdaysDay: [], periodsDay: null }
const noNight = { weekdaysNight: [], periodsNight: null }

const both: Course = {
  ...base,
  syllabusNumber: '1290',
  code: 'M42',
  name: 'プロセス演習',
  term: '秋1期',
  weekdaysDay: ['fri'],
  periodsDay: { first: 3, last: 4 },
  weekdaysNight: ['mon', 'tue'],
  periodsNight: { first: 5, last: 6 },
}
const dayOnly: Course = {
  ...base,
  ...noNight,
  syllabusNumber: '1202',
  code: 'F10',
  name: 'Linux基礎',
  term: '春1期',
  weekdaysDay: ['sat'],
  periodsDay: { first: 1, last: 1 },
}
const nightOnly: Course = {
  ...base,
  ...noDay,
  syllabusNumber: '1216',
  code: 'G21',
  name: 'Linux応用',
  term: '秋1期',
  weekdaysNight: ['thu'],
  periodsNight: { first: 6, last: 7 },
}
const noTimetable: Course = {
  ...base,
  ...noDay,
  ...noNight,
  syllabusNumber: null,
  code: null,
  name: 'ICT概論',
  term: null,
}
const courses = [both, dayOnly, nightOnly, noTimetable]

const find = (filter: Partial<CourseFilter>) =>
  filterCourses(courses, { query: '', track: 'all', term: 'all', ...filter })

test('the committed catalog: one entry is not a course, and weekdays decide on the timetable', () => {
  const catalog = getCourseCatalog()
  const listed = listCourses(catalog)

  assert.deepEqual(
    catalog.filter((course) => !listed.includes(course)).map((course) => course.name),
    ['課外イベント'],
  )
  for (const course of listed) {
    const hasWeekdays = course.weekdaysDay.length + course.weekdaysNight.length > 0
    assert.equal(getTracks(course).length > 0, hasWeekdays, course.name)
  }
})

test('day and night keep their own weekdays and periods', () => {
  assert.deepEqual(getTimetable(both, 'day'), {
    weekdays: ['fri'],
    periods: { first: 3, last: 4 },
    startTime: '13:30',
    endTime: '16:40',
  })
  assert.deepEqual(getTimetable(both, 'night'), {
    weekdays: ['mon', 'tue'],
    periods: { first: 5, last: 6 },
    startTime: '16:50',
    endTime: '20:20',
  })
  assert.equal(getTimetable(dayOnly, 'night'), null)
})

test('only a course with both tracks needs a choice', () => {
  assert.deepEqual(courses.map(getOnlyTrack), [undefined, 'day', 'night', null])
})

test('search looks at the syllabus number, the code and the name', () => {
  for (const query of ['1290', 'M42', 'm42', 'Ｍ４２', ' 1290  m42 ', 'プロセス']) {
    assert.deepEqual(find({ query }), [both], query)
  }
  assert.deepEqual(find({ query: '   ' }), courses)
  assert.deepEqual(find({ query: '山田' }), [], 'teachers are not searched')
  assert.deepEqual(find({ query: 'null' }), [], 'a missing number is not text')
})

test('filters by track and term work together with the search', () => {
  assert.deepEqual(find({ track: 'day' }), [both, dayOnly])
  assert.deepEqual(find({ track: 'night' }), [both, nightOnly])
  assert.deepEqual(find({ term: '秋1期' }), [both, nightOnly])
  assert.deepEqual(find({ query: 'linux', track: 'night', term: '秋1期' }), [nightOnly])
  assert.deepEqual(find({ query: 'linux', track: 'night', term: '春1期' }), [])
})

test('the order of a selection does not count as a change, the track does', () => {
  const a = { syllabusNumber: '1290', track: 'day' } as const
  const b = { syllabusNumber: '1287', track: null } as const

  assert.ok(isSameSelection([a, b], [b, a]))
  assert.ok(!isSameSelection([a], [{ ...a, track: 'night' }]))
  assert.ok(!isSameSelection([a], [a, b]))
  assert.ok(!isSameSelection([b], [{ syllabusNumber: '1252', track: null }]))
})
