import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summarizeDays } from '../../app/utils/schedule.ts'
import { mapDeadlines, toClassroomUrl } from '../../server/utils/deadline-mapper.ts'
import { readStudentDeadlines } from '../../server/utils/student-deadlines.ts'
import { findNextDeadline, updateDeadlines } from '../../shared/utils/deadlines.ts'

const NOW = Date.parse('2027-01-10T03:00:00Z')
const DAY = 24 * 60 * 60 * 1000
const COURSE = { id: 'c1', name: 'Course A' }

/** Classroom's `dueDate` and `dueTime` of an instant; like Google, zeros are left out. */
function due(iso: string) {
  const date = new Date(iso)
  return {
    dueDate: { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() },
    dueTime: {
      ...(date.getUTCHours() && { hours: date.getUTCHours() }),
      ...(date.getUTCMinutes() && { minutes: date.getUTCMinutes() }),
    },
  }
}

const work = (id: string, fields: Record<string, unknown> = due('2027-01-12T14:59:00Z')) => ({
  id,
  title: `Task ${id}`,
  alternateLink: `https://classroom.google.com/c/x/a/${id}/details`,
  ...fields,
})
const submission = (courseWorkId: string, state: string) => ({ courseWorkId, state })
const map = (courseWork: unknown[], submissions: unknown[]) =>
  mapDeadlines(COURSE, courseWork, submissions, NOW)
const mapOne = (fields: Record<string, unknown>) =>
  map([work('1', fields)], [submission('1', 'NEW')])

test('only unsubmitted work is listed, also with a file attached or taken back', () => {
  const states = ['NEW', 'CREATED', 'RECLAIMED_BY_STUDENT', 'TURNED_IN', 'RETURNED']
  const { deadlines, incomplete } = map(
    states.map((state) => work(state)),
    states.map((state) => submission(state, state)),
  )
  assert.deepEqual(
    deadlines.map(({ title }) => title),
    ['Task NEW', 'Task CREATED', 'Task RECLAIMED_BY_STUDENT'],
  )
  assert.equal(incomplete, false)
})

test('a deadline in UTC is shown in JST, 0:00 as 24:00 of the day before', () => {
  const cases = [
    ['2027-01-12T14:59:00Z', '2027-01-12', '23:59'],
    ['2027-01-12T15:00:00Z', '2027-01-12', '24:00'],
    ['2027-01-12T15:01:00Z', '2027-01-13', '00:01'],
    ['2027-01-12T00:00:00Z', '2027-01-12', '09:00'],
    // 0:00 JST on the first of a month and of a year.
    ['2027-01-31T15:00:00Z', '2027-01-31', '24:00'],
    ['2027-12-31T15:00:00Z', '2027-12-31', '24:00'],
  ] as const
  for (const [iso, date, time] of cases) {
    const [item] = mapOne(due(iso)).deadlines
    assert.deepEqual([item?.date, item?.time], [date, time], iso)
    assert.equal(item?.dueAt, new Date(iso).toISOString())
  }
})

test('a deadline at 0:00 on the first marks the last day of the month before', () => {
  const { deadlines } = mapOne(due('2027-01-31T15:00:00Z'))
  const days = summarizeDays({ classes: [], dayEvents: [], exams: [], deadlines })
  assert.deepEqual([...days.keys()], ['2027-01-31'])
  assert.equal(days.get('2027-01-31')?.deadlines, 1)
})

test('without a time the deadline is 23:59 UTC, as documented by Google', () => {
  const dueDate = { year: 2027, month: 1, day: 12 }
  for (const fields of [{ dueDate }, { dueDate, dueTime: null }]) {
    const [item] = mapOne(fields).deadlines
    assert.deepEqual([item?.date, item?.time], ['2027-01-13', '08:59'])
  }
  // An empty time is 0:00 UTC: Google leaves zeros out.
  assert.equal(mapOne({ dueDate, dueTime: {} }).deadlines[0]?.time, '09:00')
})

test('work without a due date is left out, a malformed one makes the list incomplete', () => {
  assert.deepEqual(mapOne({}), { deadlines: [], incomplete: false })
  for (const dueDate of [{ year: 2027, month: 2, day: 30 }, { year: 2027, month: 1 }, 'x']) {
    assert.deepEqual(mapOne({ dueDate }), { deadlines: [], incomplete: true })
  }
})

test('overdue work stays for 7 days and is marked', () => {
  const at = (offset: number) => mapOne(due(new Date(NOW + offset).toISOString())).deadlines
  assert.equal(at(60_000)[0]?.isOverdue, false)
  assert.equal(at(0)[0]?.isOverdue, true)
  assert.equal(at(-7 * DAY)[0]?.isOverdue, true)
  assert.deepEqual(at(-7 * DAY - 60_000), [])
})

test('work without a known state is reported only when it would be in the list', () => {
  const dates = { ahead: 2 * DAY, overdue: -6 * DAY, old: -8 * DAY }
  const unknown = (offset: number, submissions: unknown[]) =>
    map([work('1', due(new Date(NOW + offset).toISOString()))], submissions)

  for (const submissions of [[], [submission('1', 'SOMETHING_NEW')]]) {
    assert.deepEqual(unknown(dates.ahead, submissions), { deadlines: [], incomplete: true })
    assert.deepEqual(unknown(dates.overdue, submissions), { deadlines: [], incomplete: true })
    assert.deepEqual(unknown(dates.old, submissions), { deadlines: [], incomplete: false })
  }
  assert.deepEqual(map([work('1', {})], []), { deadlines: [], incomplete: false })
})

test('an open page marks a deadline when it passes and drops it after 7 days', () => {
  const { deadlines } = mapOne(due('2027-01-10T03:01:00Z'))
  const dueAt = Date.parse('2027-01-10T03:01:00Z')
  const overdueAt = (now: number) => updateDeadlines(deadlines, now).map((item) => item.isOverdue)
  assert.deepEqual(overdueAt(dueAt - 1), [false])
  assert.deepEqual(overdueAt(dueAt), [true])
  assert.deepEqual(overdueAt(dueAt + 7 * DAY), [true])
  assert.deepEqual(overdueAt(dueAt + 7 * DAY + 1), [])
})

test('the next deadline is the first one ahead, and moves on when it passes', () => {
  const works = ['2027-01-09T03:00:00Z', '2027-01-10T04:00:00Z', '2027-01-11T03:00:00Z']
  const { deadlines } = map(
    works.map((iso, index) => work(String(index), due(iso))),
    works.map((_, index) => submission(String(index), 'NEW')),
  )
  const nextAt = (iso: string) =>
    findNextDeadline(updateDeadlines(deadlines, Date.parse(iso)))?.title
  assert.equal(nextAt('2027-01-10T03:00:00Z'), 'Task 1')
  assert.equal(nextAt('2027-01-10T04:00:00Z'), 'Task 2')
  // All overdue: the oldest one.
  assert.equal(nextAt('2027-01-12T03:00:00Z'), 'Task 0')
  assert.equal(findNextDeadline([]), undefined)
})

test('only links to Classroom are passed on, and the work is shown without them', () => {
  const good = 'https://classroom.google.com/c/a/a/b/details'
  assert.equal(toClassroomUrl(good), good)
  for (const url of [
    'http://classroom.google.com/c/a',
    'https://classroom.google.com.example.com/',
    'https://example.com/?classroom.google.com',
    'https://classroom.google.com@example.com/',
    'https://classroom.google.com:8443/',
    'javascript:alert(1)',
    'x',
    undefined,
  ]) {
    assert.equal(toClassroomUrl(url), undefined, url)
  }
  const [item] = mapOne({ ...due('2027-01-12T14:59:00Z'), alternateLink: 'javascript:x' }).deadlines
  assert.equal(item?.title, 'Task 1')
  assert.equal(item?.url, undefined)
})

/** Stand-in for Google: answers by the end of the path; an `Error` makes that call fail. */
function fakeGoogle(courses: unknown[], answers: Record<string, unknown>) {
  return async (url: string, { query }: { query: Record<string, unknown> }) => {
    const path = url.replace('https://classroom.googleapis.com/v1/', '')
    if (path === 'courses') {
      assert.equal(query.studentId, 'me')
      assert.equal(query.courseStates, 'ACTIVE')
      // One course per page.
      const page = Number(query.pageToken ?? 0)
      const next = page + 1 < courses.length ? { nextPageToken: String(page + 1) } : {}
      return { courses: courses.slice(page, page + 1), ...next }
    }
    if (path.endsWith('studentSubmissions')) assert.equal(query.userId, 'me')
    const answer = answers[path.replace('courses/', '')]
    if (answer instanceof Error) throw answer
    return answer ?? {}
  }
}
const COURSES = ['a', 'b'].map((id) => ({ id, name: `Course ${id}` }))
const failure = (statusCode: number) => Object.assign(new Error('fake'), { statusCode })
const WORK_A = {
  'a/courseWork': { courseWork: [work('1', due('2027-01-20T03:00:00Z')), work('2')] },
  'a/courseWork/-/studentSubmissions': {
    studentSubmissions: [submission('1', 'NEW'), submission('2', 'CREATED')],
  },
}

test('work of every course is ordered by its deadline', async () => {
  const google = fakeGoogle(COURSES, {
    ...WORK_A,
    'b/courseWork': { courseWork: [work('1', due('2027-01-15T03:00:00Z'))] },
    'b/courseWork/-/studentSubmissions': { studentSubmissions: [submission('1', 'NEW')] },
  })
  const { deadlines, incomplete } = await readStudentDeadlines(google, NOW)
  assert.deepEqual(
    deadlines.map(({ id, course }) => [id, course]),
    [
      ['a-2', 'Course a'],
      ['b-1', 'Course b'],
      ['a-1', 'Course a'],
    ],
  )
  assert.equal(incomplete, false)
})

test('a course that fails leaves the others and makes the list incomplete', async () => {
  for (const path of ['b/courseWork', 'b/courseWork/-/studentSubmissions']) {
    const google = fakeGoogle(COURSES, { ...WORK_A, [path]: failure(502) })
    const { deadlines, incomplete } = await readStudentDeadlines(google, NOW)
    assert.equal(deadlines.length, 2)
    assert.equal(incomplete, true)
  }
  const unreadable = fakeGoogle([COURSES[0], { id: 'b' }], WORK_A)
  assert.equal((await readStudentDeadlines(unreadable, NOW)).incomplete, true)
})

test('it fails when every course fails or the session is lost, not without courses', async () => {
  const all = { 'a/courseWork': failure(502), 'b/courseWork': failure(502) }
  await assert.rejects(readStudentDeadlines(fakeGoogle(COURSES, all), NOW), { statusCode: 502 })

  const lost = { ...WORK_A, 'b/courseWork': failure(401) }
  await assert.rejects(readStudentDeadlines(fakeGoogle(COURSES, lost), NOW), { statusCode: 401 })

  const noScope = Object.assign(failure(403), { data: { code: 'google_scope_missing' } })
  const refused = { 'a/courseWork': noScope, 'b/courseWork': noScope }
  await assert.rejects(readStudentDeadlines(fakeGoogle(COURSES, refused), NOW), noScope)

  const malformed = { 'a/courseWork': { courseWork: 'x' }, 'b/courseWork': 'x' }
  await assert.rejects(readStudentDeadlines(fakeGoogle(COURSES, malformed), NOW))

  assert.deepEqual(await readStudentDeadlines(fakeGoogle([], {}), NOW), {
    deadlines: [],
    incomplete: false,
  })
})
