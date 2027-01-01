// Explicit import with an extension: the unit tests run this file in plain Node (`npm test`).
import { addDays, addMonths, getWeekday } from '../../shared/utils/schedule.ts'
import type {
  ScheduleClass,
  ScheduleDayEvent,
  ScheduleDeadline,
  ScheduleExam,
} from '../../shared/utils/schedule.ts'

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
  deadlines: ScheduleDeadline[]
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
