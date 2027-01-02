import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readStudentSchedule } from '../../server/utils/student-schedule.ts'

const SHARED = 'kic.ac.jp_shared@group.calendar.google.com'
const range = { from: '2026-11-01', to: '2026-11-30' }

const classEvent = (fields: Record<string, unknown> = {}) => ({
  summary: '1290 M42: ビジネスプロセス演習 / 二見',
  location: 'online only',
  start: { dateTime: '2026-11-18T13:30:00+09:00' },
  end: { dateTime: '2026-11-18T16:40:00+09:00' },
  ...fields,
})

/** Stand-in for Google: events per calendar ID; an `Error` makes that calendar fail. */
function fakeGoogle(calendars: unknown[], events: Record<string, unknown[] | Error>) {
  const requested: string[] = []
  const fetchGoogle = async (url: string) => {
    if (url.endsWith('/calendarList')) return { kind: 'calendar#calendarList', items: calendars }

    const id = decodeURIComponent(/calendars\/([^/]+)\/events$/.exec(url)?.[1] ?? '')
    requested.push(id)
    const answer = events[id]
    if (answer instanceof Error) throw answer
    // Google may leave out an empty list.
    return { kind: 'calendar#events', items: answer }
  }
  return { fetchGoogle, requested }
}

test('without a selection the shared KIC calendar is not read, even when subscribed to', async () => {
  const { fetchGoogle, requested } = fakeGoogle(
    [
      { id: 'me', primary: true, accessRole: 'owner' },
      { id: SHARED, accessRole: 'reader' },
      { id: SHARED.toUpperCase(), accessRole: 'reader' },
    ],
    { [SHARED]: [classEvent()], [SHARED.toUpperCase()]: [classEvent()] },
  )
  const schedule = await readStudentSchedule(fetchGoogle, range, SHARED)

  assert.deepEqual(requested, ['me'])
  assert.deepEqual(schedule, { classes: [], dayEvents: [], incomplete: false })
})

test('a class in two calendars appears once, with the meeting link', async () => {
  const meetingUrl = 'https://meet.google.com/abc-defg-hij'
  const calendars = [
    { id: 'me', primary: true, accessRole: 'owner' },
    { id: 'teacher', accessRole: 'reader' },
  ]

  for (const events of [
    { me: [classEvent({ hangoutLink: meetingUrl })], teacher: [classEvent()] },
    { me: [classEvent()], teacher: [classEvent({ hangoutLink: meetingUrl })] },
  ]) {
    const { fetchGoogle } = fakeGoogle(calendars, events)
    const { classes } = await readStudentSchedule(fetchGoogle, range, SHARED)
    assert.equal(classes.length, 1)
    assert.equal(classes[0]?.meetingUrl, meetingUrl)
  }
})

test('day and night sessions of one course are both kept, in order', async () => {
  const night = classEvent({
    start: { dateTime: '2026-11-18T18:50:00+09:00' },
    end: { dateTime: '2026-11-18T22:00:00+09:00' },
  })
  const { fetchGoogle } = fakeGoogle([{ id: 'me', accessRole: 'owner' }], {
    me: [night, classEvent()],
  })
  const { classes } = await readStudentSchedule(fetchGoogle, range, SHARED)
  assert.deepEqual(
    classes.map((item) => item.startTime),
    ['13:30', '18:50'],
  )
})

test('one failing calendar makes the schedule incomplete, all failing make it fail', async () => {
  const calendars = [
    { id: 'me', accessRole: 'owner' },
    { id: 'teacher', accessRole: 'reader' },
  ]
  const down = new Error('down')

  const partly = fakeGoogle(calendars, { me: [classEvent()], teacher: down })
  const schedule = await readStudentSchedule(partly.fetchGoogle, range, SHARED)
  assert.equal(schedule.classes.length, 1)
  assert.equal(schedule.incomplete, true)

  const fully = fakeGoogle(calendars, { me: down, teacher: down })
  await assert.rejects(readStudentSchedule(fully.fetchGoogle, range, SHARED), down)
})

test('a lost Google session fails even when another calendar was read', async () => {
  const lost = Object.assign(new Error('401'), { statusCode: 401 })
  const { fetchGoogle } = fakeGoogle(
    [
      { id: 'me', accessRole: 'owner' },
      { id: 'teacher', accessRole: 'reader' },
    ],
    { me: [classEvent()], teacher: lost },
  )
  await assert.rejects(readStudentSchedule(fetchGoogle, range, SHARED), lost)
})

test('every page is read, and a malformed answer is an error', async () => {
  const pages: Record<string, unknown> = {
    first: { kind: 'calendar#events', items: [classEvent()], nextPageToken: 'second' },
    second: {
      kind: 'calendar#events',
      items: [
        classEvent({
          start: { dateTime: '2026-11-25T13:30:00+09:00' },
          end: { dateTime: '2026-11-25T16:40:00+09:00' },
        }),
      ],
    },
  }
  const schedule = await readStudentSchedule(
    async (url, { query }) =>
      url.endsWith('/calendarList')
        ? { kind: 'calendar#calendarList', items: [{ id: 'me', accessRole: 'owner' }] }
        : pages[String(query.pageToken ?? 'first')],
    range,
    SHARED,
  )
  assert.equal(schedule.classes.length, 2)

  await assert.rejects(readStudentSchedule(async () => ({}), range, SHARED))
})
