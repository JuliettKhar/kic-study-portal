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

/** Stand-in for Google: events per calendar ID; an `Error` makes that calendar, or their list, fail. */
function fakeGoogle(calendars: unknown[] | Error, events: Record<string, unknown[] | Error>) {
  const requested: string[] = []
  const fetchGoogle = async (url: string) => {
    if (url.endsWith('/calendarList')) {
      if (calendars instanceof Error) throw calendars
      return { kind: 'calendar#calendarList', items: calendars }
    }

    const id = decodeURIComponent(/calendars\/([^/]+)\/events$/.exec(url)?.[1] ?? '')
    requested.push(id)
    const answer = events[id]
    if (answer instanceof Error) throw answer
    // Google may leave out an empty list.
    return { kind: 'calendar#events', items: answer }
  }
  return { fetchGoogle, requested }
}

const term = (summary: string, from: string, end: string) => ({
  summary,
  start: { date: from },
  end: { date: end },
})
const AUTUMN_1 = term('秋1期', '2026-10-12', '2026-12-06')
const OWN = [
  { id: 'me', primary: true, accessRole: 'owner' },
  { id: SHARED, accessRole: 'reader' },
  { id: SHARED.toUpperCase(), accessRole: 'reader' },
]

test('without a selection the shared KIC calendar gives its terms and presentations, nothing else', async () => {
  const shared = [
    classEvent(),
    classEvent({ summary: 'ICT概論_研究科長オリエン' }),
    classEvent({ summary: '秋2期' }),
    classEvent({ summary: '配属説明会' }),
    classEvent({ summary: '【春】中間審査発表会' }),
    term('夏季休暇', '2026-11-02', '2026-11-10'),
    term('秋1期 履修登録', '2026-11-02', '2026-11-03'),
    AUTUMN_1,
  ]
  const { fetchGoogle, requested } = fakeGoogle(OWN, {
    [SHARED]: shared,
    [SHARED.toUpperCase()]: shared,
  })
  const schedule = await readStudentSchedule(fetchGoogle, range, SHARED)

  assert.deepEqual(requested.sort(), [SHARED, 'me'].sort(), 'not read as a calendar of the student')
  assert.deepEqual(schedule, {
    classes: [],
    dayEvents: [{ date: '2026-11-18', title: '【春】中間審査発表会' }],
    terms: [{ term: '秋1期', from: '2026-10-12', to: '2026-12-05' }],
    incomplete: false,
    hasSelectedCourses: false,
  })
})

test('a presentation appears once per day, also when the student copied it', async () => {
  const title = '特定課題研究A 成果発表会'
  const event = classEvent({ summary: title })
  const { fetchGoogle } = fakeGoogle(OWN, {
    me: [event, classEvent({ summary: 'Study group' }), classEvent({ summary: 'Study group' })],
    [SHARED]: [
      event,
      event,
      term(title, '2026-11-20', '2026-11-22'),
      classEvent({ summary: title, status: 'cancelled', start: { date: '2026-11-25' } }),
      classEvent({ summary: '1290 M42: 成果発表会 / 二見' }),
    ],
  })
  const { classes, dayEvents } = await readStudentSchedule(fetchGoogle, range, SHARED)

  assert.deepEqual(
    dayEvents,
    [
      { date: '2026-11-18', title },
      { date: '2026-11-18', title: 'Study group' },
      { date: '2026-11-18', title: 'Study group' },
      { date: '2026-11-20', title },
      { date: '2026-11-21', title },
    ],
    'two events of the student with one title both stay',
  )
  assert.deepEqual(classes, [], 'a class of a course that is not selected stays hidden')
})

test('without a selection a failing shared calendar only hides the term', async () => {
  const { fetchGoogle } = fakeGoogle(OWN, { me: [classEvent()], [SHARED]: new Error('down') })
  const schedule = await readStudentSchedule(fetchGoogle, range, SHARED)

  assert.equal(schedule.classes.length, 1)
  assert.deepEqual(schedule.terms, [])
  assert.equal(schedule.incomplete, false)
})

test('without a selection the shared calendar does not hide that no own one could be read', async () => {
  const down = new Error('down')
  const { fetchGoogle } = fakeGoogle(OWN, { me: down, [SHARED]: [AUTUMN_1] })
  await assert.rejects(readStudentSchedule(fetchGoogle, range, SHARED), down)
})

test('without a selection a session lost on the shared calendar ends the request', async () => {
  const lost = Object.assign(new Error('401'), { statusCode: 401 })
  const { fetchGoogle } = fakeGoogle(OWN, { me: [classEvent()], [SHARED]: lost })
  await assert.rejects(readStudentSchedule(fetchGoogle, range, SHARED), lost)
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

test('a refused calendar list hides only the own calendars when courses are selected', async () => {
  const { fetchGoogle } = fakeGoogle(new Error('rate limit'), { [SHARED]: [classEvent()] })
  const schedule = await readStudentSchedule(fetchGoogle, range, SHARED, [
    { syllabusNumber: '1290', code: 'M42', track: 'day', hasTimetable: true },
  ])

  assert.deepEqual(
    schedule.classes.map(({ date }) => date),
    ['2026-11-18'],
  )
  assert.equal(schedule.incomplete, true)
  await assert.rejects(readStudentSchedule(fetchGoogle, range, SHARED), /rate limit/)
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
