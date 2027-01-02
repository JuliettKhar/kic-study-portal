import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { getExportRange, writeScheduleFile } from '../../server/utils/schedule-export.ts'
import { EXPORT_MARK, parseClassTitle } from '../../server/utils/schedule-mapper.ts'
import type { SelectedCourse } from '../../server/utils/selected-classes.ts'
import { readSelectedClasses, readStudentSchedule } from '../../server/utils/student-schedule.ts'

// Made-up events; course numbers and codes are those of the public catalog.
const SHARED = 'kic.ac.jp_shared@group.calendar.google.com'
const LINK = 'https://meet.google.com/abc-defg-hij'
const range = getExportRange('2027-01-02')
const down = new Error('down')

const M42_DAY: SelectedCourse = {
  syllabusNumber: '1290',
  code: 'M42',
  track: 'day',
  hasTimetable: true,
}
const NO_DAYS: SelectedCourse = {
  syllabusNumber: '1287',
  code: 'G91',
  track: null,
  hasTimetable: false,
}

const event = (id: string, title: string, date: string, start = '13:30', end = '16:40') => ({
  id,
  summary: `${title}: 見本演習 / 見本`,
  location: 'online only',
  start: { dateTime: `${date}T${start}:00+09:00` },
  end: { dateTime: `${date}T${end}:00+09:00` },
})

interface Calendars {
  shared: unknown[] | Error
  me?: unknown[] | Error
  list?: Error
}

async function read({ shared, me = [], list }: Calendars, courses = [M42_DAY]) {
  const queries: Record<string, unknown>[] = []
  const answer = await readSelectedClasses(
    async (url, { query }) => {
      if (url.endsWith('/calendarList')) {
        if (list) throw list
        return {
          kind: 'calendar#calendarList',
          items: [{ id: 'me', primary: true, accessRole: 'owner' }],
        }
      }
      queries.push(query)
      const items = url.includes('/me/') ? me : shared
      if (items instanceof Error) throw items
      return { kind: 'calendar#events', items }
    },
    range,
    SHARED,
    courses,
  )
  return { ...answer, queries }
}

/** The file as lines, continued ones joined. */
async function download(calendars: Calendars, courses?: SelectedCourse[]) {
  const { classes } = await read(calendars, courses)
  const file = await writeScheduleFile(classes, new Date('2027-01-02T00:00:00Z'))
  return file.replaceAll('\r\n ', '').split('\r\n')
}
const valuesOf = (lines: string[], name: string) =>
  lines.filter((line) => line.startsWith(`${name}:`)).map((line) => line.slice(name.length + 1))

// Rule 1

test('only classes of selected courses from the shared calendar are in the file', async () => {
  const lines = await download(
    {
      shared: [
        event('a', '1290 M42', '2027-01-08'),
        event('b', '1290 M42', '2027-01-08', '18:50', '22:00'),
        event('c', '1216 G21', '2027-01-08'),
        { ...event('d', '', '2027-01-16'), summary: '特定課題研究A 成果発表会' },
        { id: 'e', summary: '秋2期', start: { date: '2026-12-07' }, end: { date: '2027-02-21' } },
      ],
      me: [
        event('f', '1297 M32', '2027-01-09'),
        event('g', '1287 G91', '2027-01-09'),
        event('h', '1290 M42', '2027-01-10'),
        { ...event('i', '', '2027-01-09'), summary: '歯医者' },
      ],
    },
    [M42_DAY, NO_DAYS],
  )

  assert.deepEqual(valuesOf(lines, 'SUMMARY'), ['1290 M42: 見本演習 / 見本'])
  assert.deepEqual(valuesOf(lines, 'DTSTART'), ['20270108T043000Z'], 'the day class')
})

// Rule 2

test('the days reach from today to March 31 of the academic year', async () => {
  assert.deepEqual(range, { from: '2027-01-02', to: '2027-03-31' })
  assert.deepEqual(getExportRange('2027-03-31'), { from: '2027-03-31', to: '2027-03-31' })
  assert.deepEqual(getExportRange('2027-04-01'), { from: '2027-04-01', to: '2028-03-31' })

  const { classes, queries } = await read({
    shared: [
      event('a', '1290 M42', '2027-01-01'),
      event('b', '1290 M42', '2027-01-02', '09:20', '10:50'),
      event('c', '1290 M42', '2027-03-31'),
      event('d', '1290 M42', '2027-04-01'),
    ],
  })
  assert.deepEqual(
    classes.map(({ item }) => item.date),
    ['2027-01-02', '2027-03-31'],
  )
  for (const query of queries) {
    assert.equal(query.timeMin, '2027-01-02T00:00:00+09:00')
    assert.equal(query.timeMax, '2027-04-01T00:00:00+09:00')
  }
})

// Rule 3

test('an event names course, teacher, room, delivery and the meeting link', async () => {
  const shared = {
    ...event('a', '1290 M42', '2027-01-08'),
    location: 'Class room A &online at same time',
  }
  const me = { ...event('b', 'M42', '2027-01-08'), hangoutLink: LINK }
  const lines = await download({ shared: [shared], me: [me] })

  assert.deepEqual(valuesOf(lines, 'SUMMARY'), ['1290 M42: 見本演習 / 見本'])
  assert.deepEqual(valuesOf(lines, 'LOCATION'), ['Class Room A'])
  assert.deepEqual(valuesOf(lines, 'DESCRIPTION'), [
    `形式 / Format: 対面・オンライン / Classroom and online\\n会議リンク / Meeting link: ${LINK}\\n${EXPORT_MARK}`,
  ])

  const without = await download({ shared: [event('a', '1290 M42', '2027-01-08')] })
  assert.deepEqual(valuesOf(without, 'LOCATION'), [])
  assert.deepEqual(valuesOf(without, 'DESCRIPTION'), [
    `形式 / Format: オンライン / Online\\n${EXPORT_MARK}`,
  ])
})

test('the schedule recognises the title of an imported class', async () => {
  for (const title of ['見本A/B / 見本', '見本TCP/IP', '見本, 演習; 基礎 / 見本']) {
    const source = { ...event('a', '', '2027-01-08'), summary: `1290 M42: ${title}` }
    const { classes } = await read({ shared: [source] })
    const [line = ''] = valuesOf(await download({ shared: [source] }), 'SUMMARY')
    const parsed = parseClassTitle(line.replace(/\\([,;\\])/g, '$1'))

    assert.equal(parsed?.syllabusNumber, '1290')
    assert.equal(parsed?.courseCode, 'M42')
    assert.equal(parsed?.title, classes[0]?.item.title)
    assert.equal(parsed?.teacher, classes[0]?.item.teacher)
  }
})

/** What a calendar app makes of the file: one Google event per class. */
function importFile(lines: string[], toDescription = (text: string) => text) {
  const texts = (name: string) =>
    valuesOf(lines, name).map((text) =>
      text.replace(/\\(.)/g, (_, character) => (character === 'n' ? '\n' : character)),
    )
  const instants = (name: string) =>
    valuesOf(lines, name).map((value) =>
      value.replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, '$1-$2-$3T$4:$5:$6Z'),
    )
  const [descriptions, starts, ends] = [
    texts('DESCRIPTION'),
    instants('DTSTART'),
    instants('DTEND'),
  ]

  return texts('SUMMARY').map((summary, index) => ({
    id: `imported${index}`,
    summary,
    description: toDescription(descriptions[index] ?? ''),
    start: { dateTime: starts[index] },
    end: { dateTime: ends[index] },
  }))
}

test('an imported file adds no class, and its links give way to another event', async () => {
  const shared = [event('a', '1290 M42', '2027-01-08'), event('b', '1290 M42', '2027-01-15')]
  const linked = { ...event('c', 'M42', '2027-01-08'), hangoutLink: LINK }
  const lines = await download({ shared, me: [linked] })
  const newLink = 'https://meet.google.com/xyz-xyzx-xyz'
  const own = { ...linked, hangoutLink: newLink }

  // Google Calendar may keep an edited description as HTML.
  const toHtml = (text: string) =>
    text.replace(LINK, `<a href="${LINK}">${LINK}</a>`).replaceAll('\n', '<br>')
  for (const imported of [importFile(lines), importFile(lines, toHtml)]) {
    assert.equal(imported.length, 2)
    for (const [me, link] of [
      [imported, LINK],
      [[...imported, own], newLink],
    ] as const) {
      const { classes, dayEvents } = await readStudentSchedule(
        async (url) =>
          url.endsWith('/calendarList')
            ? {
                kind: 'calendar#calendarList',
                items: [{ id: 'me', primary: true, accessRole: 'owner' }],
              }
            : { kind: 'calendar#events', items: url.includes('/me/') ? me : shared },
        range,
        SHARED,
        [M42_DAY],
      )
      assert.deepEqual(
        classes.map(({ date, meetingUrl }) => [date, meetingUrl]),
        [
          ['2027-01-08', link],
          ['2027-01-15', undefined],
        ],
      )
      assert.deepEqual(dayEvents, [])

      const repeated = await read({ shared, me: [...me] })
      assert.equal(repeated.classes[0]?.item.meetingUrl, link, 'the same in the next file')
    }
  }
})

// Rule 4

const serverZone = process.env.TZ
afterEach(() => {
  if (serverZone === undefined) delete process.env.TZ
  else process.env.TZ = serverZone
})

test('the time does not depend on the time zone of the server', async () => {
  for (const zone of ['UTC', 'Asia/Tokyo', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
    process.env.TZ = zone
    const lines = await download({
      shared: [event('a', '1290 M42', '2027-01-08', '08:30', '10:00')],
    })
    assert.deepEqual(valuesOf(lines, 'DTSTART'), ['20270107T233000Z'], zone)
    assert.deepEqual(valuesOf(lines, 'DTEND'), ['20270108T010000Z'], zone)
  }
})

// Rule 5

test('the UID follows a moved event and does not show the ID of Google', async () => {
  const id = 'madeupid_20270108T043000Z'
  const source = { ...event(id, '1290 M42', '2027-01-08'), iCalUID: `${id}@google.com` }
  const before = await download({ shared: [source] })
  const after = await download({ shared: [event(id, '1290 M42', '2027-02-05', '15:10')] })
  const other = await download({ shared: [event('another', '1290 M42', '2027-01-08')] })

  const [uid = ''] = valuesOf(before, 'UID')
  assert.match(uid, /^[0-9a-f]{64}@kic-study-portal$/)
  assert.deepEqual(valuesOf(after, 'UID'), [uid])
  assert.notDeepEqual(valuesOf(after, 'DTSTART'), valuesOf(before, 'DTSTART'))
  assert.notDeepEqual(valuesOf(other, 'UID'), [uid])
  assert.equal(before.join('\n').includes('madeupid'), false)
})

test('an event without an ID is refused, because its UID would not be stable', async () => {
  const shared = [{ ...event('', '1290 M42', '2027-01-08'), id: undefined }]
  await assert.rejects(download({ shared }))
})

// Rule 8

test('no file without the shared calendar', async () => {
  const me = [event('a', '1290 M42', '2027-01-08')]
  await assert.rejects(read({ shared: down, me }), down)
  await assert.rejects(read({ shared: down, me: down }), down)
})

test('without the own calendars the classes are complete and links may be missing', async () => {
  const shared = [event('a', '1290 M42', '2027-01-08')]
  for (const failure of [{ me: down }, { list: down }]) {
    const { classes, incomplete } = await read({ shared, ...failure })
    assert.equal(classes.length, 1)
    assert.equal(incomplete, true)
  }
  assert.equal((await read({ shared })).incomplete, false)
})

test('a lost Google session ends the download, whichever calendar reports it', async () => {
  const lost = Object.assign(new Error('401'), { statusCode: 401 })
  const shared = [event('a', '1290 M42', '2027-01-08')]
  await assert.rejects(read({ shared, me: lost }), lost)
  await assert.rejects(read({ shared, list: lost }), lost)
  await assert.rejects(read({ shared: lost, me: down }), lost)
})
