import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getCourseCatalog } from '../../server/utils/course-catalog.ts'
import { EXPORT_MARK } from '../../server/utils/schedule-mapper.ts'
import { toSelectedCourses } from '../../server/utils/selected-classes.ts'
import type { SelectedCourse } from '../../server/utils/selected-classes.ts'
import { readStudentSchedule } from '../../server/utils/student-schedule.ts'

// Made-up events; course numbers and codes are those of the public catalog.
const SHARED = 'kic.ac.jp_shared@group.calendar.google.com'
const range = { from: '2026-11-01', to: '2026-11-30' }
const DAY = ['13:30', '16:40'] as const
const NIGHT = ['18:50', '22:00'] as const
const LINK = 'https://meet.google.com/abc-defg-hij'
const OTHER_LINK = 'https://meet.google.com/xyz-xyzx-xyz'

const event = (
  title: string,
  date: string,
  [start, end]: readonly [string, string],
  fields: Record<string, unknown> = {},
) => ({
  summary: `${title}: 授業 / 見本`,
  location: 'online only',
  start: { dateTime: `${date}T${start}:00+09:00` },
  end: { dateTime: `${date}T${end}:00+09:00` },
  ...fields,
})

const withLink = (hangoutLink: string) => ({ hangoutLink })

/** Both tracks, as `1290 M42` in the catalog. */
const M42_DAY: SelectedCourse = {
  syllabusNumber: '1290',
  code: 'M42',
  track: 'day',
  hasTimetable: true,
}
const M42_NIGHT: SelectedCourse = { ...M42_DAY, track: 'night' }
const NO_DAYS: SelectedCourse = {
  syllabusNumber: '1287',
  code: 'G91',
  track: null,
  hasTimetable: false,
}

type Answer = unknown[] | Error

async function read(
  selected: SelectedCourse[],
  calendars: { shared?: Answer; me?: Answer; teacher?: Answer },
) {
  const events: Record<string, Answer | undefined> = { ...calendars, [SHARED]: calendars.shared }
  return readStudentSchedule(
    async (url) => {
      if (url.endsWith('/calendarList')) {
        return {
          kind: 'calendar#calendarList',
          items: [
            { id: 'me', primary: true, accessRole: 'owner' },
            { id: 'teacher', accessRole: 'reader' },
            { id: SHARED, accessRole: 'reader' },
          ],
        }
      }
      const id = decodeURIComponent(/calendars\/([^/]+)\/events$/.exec(url)?.[1] ?? '')
      const answer = events[id]
      if (answer instanceof Error) throw answer
      return { kind: 'calendar#events', items: answer ?? [] }
    },
    range,
    SHARED,
    selected,
  )
}

const summarize = ({ classes }: Awaited<ReturnType<typeof read>>) =>
  classes.map(({ date, startTime, meetingUrl }) => [date, startTime, meetingUrl])

// Rule 6

test('the shared calendar gives date, time and room; own events add only the link', async () => {
  const { classes } = await read([M42_DAY], {
    shared: [event('1290 M42', '2026-11-20', ['15:10', '18:20'], { location: 'Class room A' })],
    me: [
      event('1290 M42', '2026-11-20', DAY, {
        ...withLink(LINK),
        location: 'Class room C &online',
      }),
    ],
    teacher: [event('1290 M42', '2026-11-20', DAY)],
  })

  assert.equal(classes.length, 1, 'neither copy is a class of its own')
  const [item] = classes
  assert.equal(item?.startTime, '15:10')
  assert.equal(item?.endTime, '18:20')
  assert.equal(item?.room, 'Class Room A')
  assert.equal(item?.delivery, 'classroom')
  assert.equal(item?.meetingUrl, LINK)
})

test('only selected courses come from the shared calendar, others from own calendars', async () => {
  const schedule = await read([M42_DAY], {
    shared: [
      event('1290 M42', '2026-11-20', DAY),
      event('1216 G21', '2026-11-20', DAY),
      event('1297 M32', '2026-11-19', DAY),
      { summary: '秋1期', start: { date: '2026-11-01' }, end: { date: '2026-11-29' } },
    ],
    me: [event('1297 M32', '2026-11-18', DAY, withLink(LINK))],
  })

  assert.deepEqual(summarize(schedule), [
    ['2026-11-18', '13:30', LINK],
    ['2026-11-20', '13:30', undefined],
  ])
  assert.deepEqual(schedule.dayEvents, [])
  assert.equal(schedule.incomplete, false)
})

test('a course with days has no exception: a copy missing from the shared calendar is hidden', async () => {
  const copies = [
    event('1290 M42', '2026-11-27', DAY, withLink(LINK)),
    event('M42', '2026-11-28', DAY),
  ]

  assert.deepEqual((await read([M42_DAY], { shared: [], me: copies })).classes, [])
  const other = await read([M42_DAY], {
    shared: [event('1290 M42', '2026-11-20', DAY)],
    me: copies,
  })
  assert.deepEqual(summarize(other), [['2026-11-20', '13:30', undefined]])
})

test('a course without days keeps own classes while the shared calendar has none of it', async () => {
  const me = [event('1287 G91', '2026-11-18', DAY, withLink(LINK))]
  const unrelated = event('1216 G21', '2026-11-20', DAY)

  const kept = await read([NO_DAYS], { shared: [unrelated], me })
  assert.deepEqual(summarize(kept), [['2026-11-18', '13:30', LINK]])
  assert.equal(kept.incomplete, false)

  const replaced = await read([NO_DAYS], { shared: [event('1287 G91', '2026-11-25', DAY)], me })
  assert.deepEqual(summarize(replaced), [['2026-11-25', '13:30', undefined]])
})

// Rule 7

test('a course with both tracks shows the selected one; night starts at 16:50', async () => {
  const shared = [
    event('1290 M42', '2026-11-20', ['16:49', '18:20']),
    event('1290 M42', '2026-11-20', ['16:50', '20:20']),
    event('1290 M42', '2026-11-27', NIGHT),
  ]

  assert.deepEqual(summarize(await read([M42_DAY], { shared })), [
    ['2026-11-20', '16:49', undefined],
  ])
  assert.deepEqual(summarize(await read([M42_NIGHT], { shared })), [
    ['2026-11-20', '16:50', undefined],
    ['2026-11-27', '18:50', undefined],
  ])
})

test('F30 and G41 have one track in the catalog and show their evening classes too', async () => {
  const selected = toSelectedCourses(
    [
      { syllabusNumber: '1203', track: 'day' },
      { syllabusNumber: '1241', track: 'day' },
    ],
    getCourseCatalog(),
  )
  const shared = [
    event('1203 F30', '2026-11-14', ['09:20', '12:30']),
    event('1203 F30', '2026-11-19', NIGHT),
    event('1241 G41', '2026-11-21', ['09:20', '12:30']),
    event('1241 G41', '2026-11-25', ['19:00', '22:00']),
  ]
  assert.equal((await read(selected, { shared })).classes.length, 4)
})

test('the catalog decides on tracks, and a course it no longer has is not selected', () => {
  const selected = toSelectedCourses(
    [
      { syllabusNumber: '1290', track: 'night' },
      { syllabusNumber: '1287', track: null },
      { syllabusNumber: '9999', track: 'day' },
    ],
    getCourseCatalog(),
  )
  assert.deepEqual(selected, [M42_NIGHT, NO_DAYS])
})

test('a course that got both tracks after it was saved waits for a choice', () => {
  const stored = [{ syllabusNumber: '1290', track: null }]
  assert.deepEqual(toSelectedCourses(stored, getCourseCatalog()), [])
})

// Rule 8

test('a link is matched by course code and day, also without number or after a move', async () => {
  const shared = [event('1290 M42', '2026-11-20', ['15:10', '16:40'])]

  for (const own of [
    event('M42', '2026-11-20', DAY, withLink(LINK)),
    event('1290 M42', '2026-11-20', NIGHT, withLink(LINK)),
  ]) {
    assert.deepEqual(summarize(await read([M42_DAY], { shared, me: [own] })), [
      ['2026-11-20', '15:10', LINK],
    ])
  }
  for (const own of [
    event('M42', '2026-11-21', DAY, withLink(LINK)),
    event('G21', '2026-11-20', DAY, withLink(LINK)),
    event('1299 M42', '2026-11-20', DAY, withLink(LINK)),
  ]) {
    const { classes } = await read([M42_DAY], { shared, me: [own] })
    const item = classes.find(({ startTime }) => startTime === '15:10')
    assert.equal(item?.meetingUrl, undefined, own.summary)
  }
})

test('with day and night classes on one day, the link of the other one is not taken', async () => {
  const day = event('1290 M42', '2026-11-20', DAY)
  const night = event('1290 M42', '2026-11-20', NIGHT)
  const nightLink = event('M42', '2026-11-20', NIGHT, withLink(OTHER_LINK))

  // Both in the shared calendar, or both in the student's own.
  for (const calendars of [
    { shared: [day, night], me: [nightLink] },
    { shared: [day], me: [nightLink], teacher: [day] },
  ]) {
    assert.deepEqual(summarize(await read([M42_DAY], calendars)), [
      ['2026-11-20', '13:30', undefined],
    ])
  }

  const me = [nightLink, event('M42', '2026-11-20', DAY, withLink(LINK))]
  const shared = [day, night]
  assert.equal((await read([M42_DAY], { shared, me })).classes[0]?.meetingUrl, LINK)
  assert.equal((await read([M42_NIGHT], { shared, me })).classes[0]?.meetingUrl, OTHER_LINK)
})

test('the event to add a missing link to is the own copy, never the shared event', async () => {
  const eventUrl = 'https://www.google.com/calendar/event?eid=own'
  const shared = [event('1290 M42', '2026-11-20', DAY, { htmlLink: `${eventUrl}-shared` })]

  const copied = await read([M42_DAY], {
    shared,
    me: [event('M42', '2026-11-20', DAY, { htmlLink: eventUrl })],
  })
  assert.equal(copied.classes[0]?.eventUrl, eventUrl)
  assert.equal((await read([M42_DAY], { shared })).classes[0]?.eventUrl, undefined)
})

// Rule 9

test('when the shared calendar fails, own classes are shown and marked as incomplete', async () => {
  const me = [
    event('1290 M42', '2026-11-20', DAY, withLink(LINK)),
    event('1287 G91', '2026-11-18', DAY),
  ]
  const schedule = await read([M42_DAY, NO_DAYS], { shared: new Error('down'), me })

  assert.deepEqual(summarize(schedule), [
    ['2026-11-18', '13:30', undefined],
    ['2026-11-20', '13:30', LINK],
  ])
  assert.equal(schedule.incomplete, true)
})

test('when own calendars fail, selected courses are still shown and marked as incomplete', async () => {
  const down = new Error('down')
  const shared = [event('1290 M42', '2026-11-20', DAY), event('1216 G21', '2026-11-20', DAY)]
  const schedule = await read([M42_DAY], { shared, me: down, teacher: down })

  assert.deepEqual(summarize(schedule), [['2026-11-20', '13:30', undefined]])
  assert.equal(schedule.incomplete, true)
  await assert.rejects(read([M42_DAY], { shared: down, me: down, teacher: down }), down)
})

test('a session lost on the shared calendar ends the request', async () => {
  const lost = Object.assign(new Error('401'), { statusCode: 401 })
  await assert.rejects(read([M42_DAY], { shared: lost, me: [] }), lost)
})

// Imported copies of the exported file (#76)

const exportedCopy = (date: string, time: readonly [string, string], link: string) =>
  event('1290 M42', date, time, {
    description: `会議リンク / Meeting link: ${link}\n${EXPORT_MARK}`,
  })

test('the link of an exported copy comes after every other one', async () => {
  const shared = [event('1290 M42', '2026-11-20', DAY)]
  const copy = exportedCopy('2026-11-20', DAY, OTHER_LINK)
  // Another time, so that only the mark can decide and not the match of the start time.
  const own = event('1290 M42', '2026-11-20', ['13:00', '16:40'], withLink(LINK))

  for (const me of [
    [copy, own],
    [own, copy],
  ]) {
    assert.equal((await read([M42_DAY], { shared, me })).classes[0]?.meetingUrl, LINK)
  }

  const linked = [event('1290 M42', '2026-11-20', DAY, withLink(LINK))]
  const fromShared = await read([M42_DAY], { shared: linked, me: [copy] })
  assert.equal(fromShared.classes[0]?.meetingUrl, LINK, 'the school changed its link')

  const only = await read([M42_DAY], { shared, me: [copy] })
  assert.equal(only.classes[0]?.meetingUrl, OTHER_LINK, 'better than none')
})

test('a class that is not selected also prefers the link of the other event', async () => {
  const copy = exportedCopy('2026-11-20', DAY, OTHER_LINK)
  const teacher = [event('1290 M42', '2026-11-20', DAY, withLink(LINK))]

  const schedule = await read([], { me: [copy], teacher })
  assert.deepEqual(summarize(schedule), [['2026-11-20', '13:30', LINK]])
})

test('a class moved after the import is shown once, at its new time', async () => {
  const schedule = await read([M42_DAY], {
    shared: [event('1290 M42', '2026-11-24', ['15:10', '16:40'])],
    me: [exportedCopy('2026-11-20', DAY, LINK)],
  })
  assert.deepEqual(summarize(schedule), [['2026-11-24', '15:10', undefined]])
})
