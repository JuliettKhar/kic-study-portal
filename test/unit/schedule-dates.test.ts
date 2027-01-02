import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  formatJstDate,
  getMarks,
  getMonthWeeks,
  getOtherWeekMonth,
  getTrustedSummary,
  getWeekDays,
  summarizeDays,
} from '../../app/utils/schedule.ts'
import {
  addDays,
  addMonths,
  findTerm,
  getJstToday,
  isDateString,
  listDays,
  toJst,
} from '../../shared/utils/schedule.ts'

test('today follows Japan, not UTC', () => {
  assert.equal(getJstToday(new Date('2026-12-31T14:59:59Z')), '2026-12-31')
  assert.equal(getJstToday(new Date('2026-12-31T15:00:00Z')), '2027-01-01')
  assert.deepEqual(toJst(new Date('2026-11-18T00:20:00Z')), { date: '2026-11-18', time: '09:20' })
})

test('days and months cross year ends and leap days', () => {
  assert.equal(addDays('2027-01-01', -1), '2026-12-31')
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29')
  assert.equal(addMonths('2027-01-31', 1), '2027-02-28')
  assert.equal(addMonths('2027-01-15', -1), '2026-12-15')
  assert.deepEqual(listDays('2026-12-31', '2027-01-02'), ['2026-12-31', '2027-01-01', '2027-01-02'])
})

test('a month grid starts on Sunday and has four to six weeks', () => {
  const october = getMonthWeeks('2024-10')
  assert.equal(october.length, 5)
  assert.equal(october[0]?.[0], '2024-09-29')
  assert.equal(getMonthWeeks('2026-02').length, 4)
  assert.equal(getMonthWeeks('2026-08').length, 6)
})

test('a week runs from Monday to Sunday, also across months and years', () => {
  const week = getWeekDays('2027-01-02')
  assert.equal(week.length, 7)
  assert.deepEqual([week[0], week[6]], ['2026-12-28', '2027-01-03'])
  // Sunday closes the week, Monday opens the next one.
  assert.deepEqual(getWeekDays('2027-01-03'), week)
  assert.equal(getWeekDays('2027-01-04')[0], '2027-01-04')
})

test('a week that reaches into another month names it, from either side', () => {
  assert.equal(getOtherWeekMonth('2027-01-02'), '2026-12')
  assert.equal(getOtherWeekMonth('2026-12-29'), '2027-01')
  assert.equal(getOtherWeekMonth('2027-01-13'), '2027-01')
})

test('a day is marked once per kind', () => {
  assert.deepEqual(getMarks(), [])
  assert.deepEqual(getMarks({ classes: 3, deadlines: 0, exams: 1, labels: ['x'] }), [
    'class',
    'exam',
  ])
})

test('only existing days written as YYYY-MM-DD are accepted', () => {
  assert.ok(isDateString('2028-02-29'))
  for (const value of ['2027-02-29', '2027-13-01', '2027-1-1', '', undefined, ['2027-01-01']]) {
    assert.equal(isDateString(value), false, String(value))
  }
})

test('dates are formatted for the JST day', () => {
  assert.equal(formatJstDate('2024-10-08', 'en-US', { month: 'short', day: 'numeric' }), 'Oct 8')
})

test('the calendar counts classes and collects labels per day', () => {
  const day = { date: '2026-11-18' }
  const days = summarizeDays({
    classes: [1, 2].map((id) => ({
      ...day,
      id: String(id),
      startTime: '09:20',
      endTime: '10:50',
      delivery: 'online' as const,
      title: 'x',
    })),
    deadlines: [],
    exams: [],
    dayEvents: [{ ...day, title: 'スポーツデー' }],
  })
  assert.deepEqual(days.get('2026-11-18'), {
    classes: 2,
    deadlines: 0,
    exams: 0,
    labels: ['スポーツデー'],
  })
})

test('a term covers its first and last day, and days between two terms have none', () => {
  const terms = [
    { term: '秋1期', from: '2026-10-12', to: '2026-12-05' },
    { term: '秋2期', from: '2026-12-07', to: '2027-02-20' },
  ]
  const days = ['2026-10-11', '2026-10-12', '2026-12-05', '2026-12-06', '2026-12-07', '2027-02-21']
  assert.deepEqual(
    days.map((day) => findTerm(terms, day)),
    [undefined, '秋1期', '秋1期', undefined, '秋2期', undefined],
  )
})

test('deadlines stay on the calendar while the classes are loading or failed', () => {
  const both = { classes: 2, deadlines: 1, exams: 0, labels: ['x'] }
  assert.deepEqual(getMarks(getTrustedSummary(both, 'ready')), ['class', 'deadline'])
  for (const status of ['loading', 'error'] as const) {
    assert.deepEqual(getTrustedSummary(both, status), {
      classes: 0,
      deadlines: 1,
      exams: 0,
      labels: [],
    })
    assert.equal(getTrustedSummary({ ...both, deadlines: 0 }, status), undefined)
  }
})
