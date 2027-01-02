import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findCourse, getCourseCatalog } from '../../server/utils/course-catalog.ts'
import { CourseCatalogError, parseCourseCatalog } from '../../server/utils/course-parser.ts'

const course = {
  syllabusNumber: '1290',
  code: 'M42',
  name: 'ビジネスプロセス演習',
  teacher: '二見',
  term: '秋1期',
  weekdaysDay: ['fri'],
  weekdaysNight: [],
  periodsDay: { first: 3, last: 4 },
  periodsNight: null,
  sessions: 15,
  notionUrl: 'https://rural-justice-1e7.notion.site/32693aa7f8ad4e5f9a44f684dfe81d5a',
  moodleUrl: 'https://moodle.kic.ac.jp/course/view.php?id=1091',
  introVideoUrl: null,
  academicYear: 2025,
}

const syllabus = {
  grading: { finalExam: 20, report: 40, presentation: 40 },
  examSessions: [15, 16],
  examFormat: 'レポート',
  guestTeachers: [{ name: '大寺 亮', sessions: [7, 8] }],
}

test('the committed catalog is valid and complete', () => {
  const courses = getCourseCatalog()

  assert.equal(courses.length, 35)
  assert.deepEqual(
    courses.filter((item) => item.code === null).map((item) => item.name),
    ['特定課題研究A', '特定課題研究B', 'ICT概論', '課外イベント'],
  )
})

test('a course is found by syllabus number, then by code', () => {
  assert.equal(findCourse('1290')?.code, 'M42')
  assert.equal(findCourse('M42')?.syllabusNumber, '1290')
  assert.equal(findCourse('1252')?.name, '特定課題研究A')

  for (const key of ['', '9999', 'null', 'm42']) assert.equal(findCourse(key), undefined)
})

test('syllabus fields are optional', () => {
  assert.deepEqual(parseCourseCatalog([course]), [course])
  assert.deepEqual(parseCourseCatalog([{ ...course, ...syllabus }]), [{ ...course, ...syllabus }])
})

test('invalid catalog data is refused with the name of the field', () => {
  const invalid: [object, RegExp][] = [
    [{ meetingUrl: 'https://meet.google.com/abc-defg-hij' }, /meetingUrl must be removed/],
    [{ syllabusNumber: 1290 }, /syllabusNumber/],
    [{ code: 'M4' }, /code/],
    [{ name: '' }, /name/],
    [{ term: '秋１期' }, /term/],
    [{ weekdaysDay: ['金Fri'] }, /weekdaysDay/],
    [{ weekdaysDay: ['fri', 'mon'] }, /weekdaysDay/],
    [{ weekdaysDay: ['fri', 'fri'] }, /weekdaysDay/],
    [{ weekdaysDay: [] }, /periodsDay/],
    [{ weekdaysNight: ['fri'] }, /periodsNight/],
    [{ periodsDay: { first: 4, last: 3 } }, /periodsDay\.last/],
    [{ periodsDay: { first: 4, last: 8 } }, /periodsDay\.last/],
    // Day and night swapped by mistake.
    [{ periodsDay: { first: 6, last: 7 } }, /periodsDay\.first/],
    [{ weekdaysNight: ['fri'], periodsNight: { first: 3, last: 4 } }, /periodsNight\.first/],
    [{ sessions: '15' }, /sessions/],
    [{ moodleUrl: 'javascript:alert(1)' }, /moodleUrl/],
    [{ notionUrl: 'https://rural-justice-1e7.notion.site/F10-Linux-aeee' }, /notionUrl/],
    [{ introVideoUrl: 'https://drive.google.com.evil.example/file/d/x' }, /introVideoUrl/],
    [{ academicYear: '2025' }, /academicYear/],
    [{ academicYear: undefined }, /academicYear/],
    [{ grading: { report: 50, finalExam: 40 } }, /grading must be 100 in total/],
    [{ grading: {} }, /grading/],
    [{ examSessions: [16, 15] }, /examSessions/],
    [{ guestTeachers: [{ name: '大寺 亮', email: 'x@example.com', sessions: [1] }] }, /email/],
  ]

  for (const [change, message] of invalid) {
    assert.throws(
      () => parseCourseCatalog([{ ...course, ...change }]),
      (error) => error instanceof CourseCatalogError && message.test(error.message),
      `accepted ${JSON.stringify(change)}`,
    )
  }

  const { teacher: _teacher, ...incomplete } = course
  assert.throws(() => parseCourseCatalog([incomplete]), /teacher must be present/)
  assert.throws(() => parseCourseCatalog([course, { ...course, code: 'M43' }]), /1290 is repeated/)
  assert.throws(
    () => parseCourseCatalog([course, { ...course, syllabusNumber: '1291' }]),
    /M42 is repeated/,
  )
  assert.throws(
    () => parseCourseCatalog([course, { ...course, syllabusNumber: '1' }]),
    /courses\[1\]/,
  )
  for (const payload of [null, {}, [], [null]]) {
    assert.throws(() => parseCourseCatalog(payload), CourseCatalogError)
  }
})
