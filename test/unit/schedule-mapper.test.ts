import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getDelivery,
  getPeriods,
  getRoom,
  mapEvents,
  mergeClasses,
  parseClassTitle,
  readTerms,
} from '../../server/utils/schedule-mapper.ts'

const range = { from: '2026-11-01', to: '2026-11-30' }
const primary = { id: 'me', isPrimary: true, isEditable: true }
const subscribed = { id: 'teacher', isPrimary: false, isEditable: false }

const hybridEvent = {
  status: 'confirmed',
  summary: '1227 G31: ICT概論 / 二見',
  location: 'Class room A &online at same time, 神戸情報大学院大学-3-Class Room A (40)',
  description: 'https://zoom.us/j/1',
  htmlLink: 'https://www.google.com/calendar/event?eid=x',
  start: { dateTime: '2026-11-18T09:20:00+09:00' },
  end: { dateTime: '2026-11-18T12:30:00+09:00' },
}

test('class titles are split into number, code, course and teacher', () => {
  assert.deepEqual(parseClassTitle('1290 M42: ビジネスプロセス演習 / 二見'), {
    syllabusNumber: '1290',
    courseCode: 'M42',
    title: 'ビジネスプロセス演習',
    teacher: '二見',
  })
  assert.equal(parseClassTitle('1301 S10: 特定課題研究A/B / 二見')?.title, '特定課題研究A/B')
  assert.equal(parseClassTitle('1301 S10：データベース／佐藤')?.teacher, '佐藤')
  assert.deepEqual(parseClassTitle('1301 S10: データベース'), {
    syllabusNumber: '1301',
    courseCode: 'S10',
    title: 'データベース',
  })

  // Students may leave out the syllabus number.
  assert.deepEqual(parseClassTitle('M42: ビジネスプロセス演習'), {
    syllabusNumber: undefined,
    courseCode: 'M42',
    title: 'ビジネスプロセス演習',
  })

  // A slash inside a course name is not a teacher.
  assert.deepEqual(parseClassTitle('1301 S10: TCP/IP'), {
    syllabusNumber: '1301',
    courseCode: 'S10',
    title: 'TCP/IP',
  })
  assert.equal(parseClassTitle('1301 S10: TCP/IP / 山田')?.title, 'TCP/IP')
  assert.equal(parseClassTitle('1301 S10: データベース/佐藤')?.teacher, '佐藤')

  for (const title of ['Sports day', 'Meeting: room 5', 'AB12: note', 'Dentist 10:00', '']) {
    assert.equal(parseClassTitle(title), null, title)
  }
})

test('a class without the syllabus number is the same class as the one with it', () => {
  const own = { ...hybridEvent, summary: 'G31: ICT概論', description: undefined }
  const mine = mapEvents([own], primary, range)
  const teachers = mapEvents([hybridEvent], subscribed, range)

  assert.equal(mine.classes.length, 1)
  assert.deepEqual(mine.dayEvents, [])
  assert.equal(mergeClasses([...mine.classes, ...teachers.classes]).length, 1)
})

test('a title without the number is not trusted in a calendar of someone else', () => {
  const event = { ...hybridEvent, summary: 'B12: private note' }
  assert.deepEqual(mapEvents([event], subscribed, range), { classes: [], dayEvents: [] })
})

test('two groups of one course at the same time are both kept', () => {
  const titles = ['G31: ICT概論', '1227 G31: ICT概論 / 二見', '1228 G31: ICT概論 / 佐藤']
  const events = titles.map((summary) => ({ ...hybridEvent, summary }))

  for (const order of [events, events.toReversed()]) {
    const ids = mergeClasses(mapEvents(order, primary, range).classes).map(({ id }) => id)
    assert.equal(ids.length, 2)
    assert.equal(new Set(ids).size, 2)
  }
})

test('periods follow the time range, not the exact start', () => {
  assert.deepEqual(getPeriods('09:20', '10:50'), { first: 1, last: 1 })
  assert.deepEqual(getPeriods('09:20', '12:30'), { first: 1, last: 2 })
  assert.deepEqual(getPeriods('13:30', '16:40'), { first: 3, last: 4 })
  assert.deepEqual(getPeriods('16:50', '20:20'), { first: 5, last: 6 })
  assert.deepEqual(getPeriods('18:50', '22:00'), { first: 6, last: 7 })
  // Starts late and runs five minutes into the 7th period.
  assert.deepEqual(getPeriods('19:05', '20:35'), { first: 6, last: 6 })
  // Lunch break.
  assert.equal(getPeriods('12:30', '13:30'), undefined)
})

test('delivery and room are read from free text', () => {
  const cases = [
    ['online only', 'online', undefined],
    ['', 'online', undefined],
    [
      'Class room C (in person only), 神戸情報大学院大学-3-Class Room C (30)',
      'classroom',
      'Class Room C',
    ],
    [hybridEvent.location, 'hybrid', 'Class Room A'],
    ['神戸情報大学院大学-3-Class Room A (40)', 'classroom', 'Class Room A'],
    ['Classroom B / Online', 'hybrid', 'Class Room B'],
    ['https://zoom.us/j/1', 'online', undefined],
    ['Main Hall (2F)', 'classroom', 'Main Hall'],
  ] as const

  for (const [location, delivery, room] of cases) {
    assert.equal(getDelivery(location), delivery, location)
    assert.equal(getRoom(location), room, location)
  }

  assert.equal(getDelivery('', 'Classroom A / Online'), 'hybrid')
  assert.equal(getRoom('', 'Classroom A / Online'), 'Class Room A')
})

test('a meeting link makes a class joinable when the place does not say so', () => {
  const cases = [
    ['Zoom', 'online', undefined],
    ['Google Meet', 'online', undefined],
    ['Class room A', 'hybrid', 'Class Room A'],
    ['Main Hall', 'hybrid', 'Main Hall'],
    ['Class room C (in person only)', 'classroom', 'Class Room C'],
  ] as const

  for (const [location, delivery, room] of cases) {
    const event = { ...hybridEvent, location }
    const item = mapEvents([event], primary, range).classes[0]?.item
    assert.deepEqual([item?.delivery, item?.room], [delivery, room], location)
  }

  // Without a link the service name alone still means online.
  assert.equal(getDelivery('Zoom'), 'online')
})

test('a hybrid class over two periods keeps room, link and periods', () => {
  const { classes, dayEvents } = mapEvents([hybridEvent], primary, range)

  assert.deepEqual(dayEvents, [])
  assert.deepEqual(
    classes.map(({ item }) => item),
    [
      {
        id: '1227-2026-11-18-09:20',
        date: '2026-11-18',
        periods: { first: 1, last: 2 },
        startTime: '09:20',
        endTime: '12:30',
        delivery: 'hybrid',
        title: 'ICT概論',
        teacher: '二見',
        room: 'Class Room A',
        meetingUrl: 'https://zoom.us/j/1',
        eventUrl: 'https://www.google.com/calendar/event?eid=x',
      },
    ],
  )
})

test('times with another offset are shown in JST', () => {
  const event = {
    ...hybridEvent,
    start: { dateTime: '2026-11-17T22:00:00-02:20' },
    end: { dateTime: '2026-11-18T03:30:00Z' },
  }
  const item = mapEvents([event], primary, range).classes[0]?.item
  assert.deepEqual([item?.date, item?.startTime, item?.endTime], ['2026-11-18', '09:20', '12:30'])
})

test('a read-only event has no edit link, and foreign links are dropped', () => {
  assert.equal(mapEvents([hybridEvent], subscribed, range).classes[0]?.item.eventUrl, undefined)

  const event = { ...hybridEvent, htmlLink: 'https://evil.com/calendar' }
  assert.equal(mapEvents([event], primary, range).classes[0]?.item.eventUrl, undefined)
})

test('other events come only from the primary calendar', () => {
  const events = [
    { summary: 'スポーツデー', start: { date: '2026-11-03' }, end: { date: '2026-11-04' } },
    { summary: 'Trip', start: { date: '2026-10-30' }, end: { date: '2026-11-03' } },
    {
      summary: 'Late party',
      start: { dateTime: '2026-11-10T20:00:00+09:00' },
      end: { dateTime: '2026-11-11T00:00:00+09:00' },
    },
    { summary: '秋1期', start: { date: '2026-10-12' }, end: { date: '2026-12-07' } },
    {
      summary: 'Birthday',
      eventType: 'birthday',
      start: { date: '2026-11-05' },
      end: { date: '2026-11-06' },
    },
  ]

  assert.deepEqual(mapEvents(events, primary, range).dayEvents, [
    { date: '2026-11-03', title: 'スポーツデー' },
    { date: '2026-11-01', title: 'Trip' },
    { date: '2026-11-02', title: 'Trip' },
    { date: '2026-11-10', title: 'Late party' },
  ])
  assert.deepEqual(mapEvents(events, subscribed, range).dayEvents, [])
})

test('only all-day events named exactly like a term are terms, without the end date of Google', () => {
  const marker = (summary: unknown, fields: Record<string, unknown> = {}) => ({
    summary,
    start: { date: '2026-12-07' },
    end: { date: '2027-02-21' },
    ...fields,
  })
  const term = { term: '秋2期', from: '2026-12-07', to: '2027-02-20' }

  assert.deepEqual(readTerms([marker('秋2期'), marker(' 秋 ２ 期 ')]), [term, term])
  assert.deepEqual(
    readTerms([
      marker('秋4期'),
      marker('秋2期 履修登録'),
      marker('夏季休暇'),
      marker('秋2期', { status: 'cancelled' }),
      marker('秋2期', {
        start: { dateTime: '2026-12-07T09:20:00+09:00' },
        end: { dateTime: '2026-12-07T12:30:00+09:00' },
      }),
      marker('秋2期', { start: { date: 'soon' } }),
      marker(2),
      null,
    ]),
    [],
  )
})

test('cancelled and malformed events are skipped', () => {
  const events = [
    { ...hybridEvent, status: 'cancelled' },
    { ...hybridEvent, start: { dateTime: 'tomorrow' } },
    { ...hybridEvent, end: hybridEvent.start },
    { summary: 42, start: null },
    null,
    'text',
  ]
  assert.deepEqual(mapEvents(events, subscribed, range), { classes: [], dayEvents: [] })
})
