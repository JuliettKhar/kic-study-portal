// Explicit import with an extension: the unit tests run this file in plain Node (`npm test`).
import { addDays, addMonths, getWeekday, listDays, toMonth } from '../../shared/utils/schedule.ts'
import type { Deadline } from '../../shared/utils/deadlines.ts'
import type { ScheduleClass, ScheduleDayEvent, ScheduleExam } from '../../shared/utils/schedule.ts'

/**
 * State of one data source, so a failing source does not hide the others.
 * `planned`: the source is not connected yet.
 */
export type ScheduleStatus = 'ready' | 'loading' | 'error' | 'planned'

/** What the calendar shows for one day. */
export interface CalendarDaySummary {
  classes: number
  deadlines: number
  exams: number
  /** Other events of the day, e.g. a sports day. */
  labels: string[]
}

const JST = 'Asia/Tokyo'

/** Full Sunday-to-Saturday weeks covering a `YYYY-MM` month, with days of the adjacent months. */
export function getMonthWeeks(month: string): string[][] {
  const first = `${month}-01`
  const last = addDays(addMonths(first, 1), -1)
  const weeks: string[][] = []

  for (let day = addDays(first, -getWeekday(first)); day <= last; day = addDays(day, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, index) => addDays(day, index)))
  }

  return weeks
}

/** Monday to Sunday of the week a day belongs to. */
export function getWeekDays(date: string): string[] {
  const monday = addDays(date, -((getWeekday(date) + 6) % 7))
  return listDays(monday, addDays(monday, 6))
}

/** The other `YYYY-MM` month in the week of a day; its own month when the week has only one. */
export function getOtherWeekMonth(date: string): string {
  const own = toMonth(date)
  return (
    getWeekDays(date)
      .map(toMonth)
      .find((month) => month !== own) ?? own
  )
}

/**
 * What may be shown of a day. Classes and events are not trusted while the calendar is loading or
 * failed; deadlines come from another source, so they stay.
 */
export function getTrustedSummary(
  summary: CalendarDaySummary | undefined,
  calendarStatus: ScheduleStatus,
): CalendarDaySummary | undefined {
  if (calendarStatus === 'ready' || !summary) return summary
  return summary.deadlines > 0
    ? { classes: 0, deadlines: summary.deadlines, exams: 0, labels: [] }
    : undefined
}

/** What the dots of a calendar day stand for. */
export type CalendarMark = 'class' | 'deadline' | 'exam'

export function getMarks(summary?: CalendarDaySummary): CalendarMark[] {
  const marks: CalendarMark[] = []
  if (summary?.classes) marks.push('class')
  if (summary?.deadlines) marks.push('deadline')
  if (summary?.exams) marks.push('exam')
  return marks
}

/** Formats a JST day for display (ADR-0004: always in JST). */
export function formatJstDate(
  date: string,
  language: string,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Intl.DateTimeFormat(language, { ...options, timeZone: JST }).format(
    new Date(`${date}T00:00:00+09:00`),
  )
}

/** Groups everything the calendar marks by day. */
export function summarizeDays(source: {
  classes: ScheduleClass[]
  deadlines: Deadline[]
  exams: ScheduleExam[]
  dayEvents: ScheduleDayEvent[]
}): Map<string, CalendarDaySummary> {
  const days = new Map<string, CalendarDaySummary>()

  const dayOf = (date: string) => {
    const day = days.get(date) ?? { classes: 0, deadlines: 0, exams: 0, labels: [] }
    days.set(date, day)
    return day
  }

  for (const item of source.classes) dayOf(item.date).classes++
  for (const item of source.deadlines) dayOf(item.date).deadlines++
  for (const item of source.exams) dayOf(item.date).exams++
  for (const item of source.dayEvents) dayOf(item.date).labels.push(item.title)

  return days
}
