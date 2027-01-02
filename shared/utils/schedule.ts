/** `hybrid` runs in a classroom and online at the same time. */
export type ScheduleDelivery = 'online' | 'classroom' | 'hybrid'

export interface SchedulePeriods {
  first: number
  last: number
}

export interface ScheduleClass {
  id: string
  /** JST day, `YYYY-MM-DD`. */
  date: string
  /** First and last period; equal for a single-period class. Absent outside the period table. */
  periods?: SchedulePeriods
  /** JST time, `HH:mm`. */
  startTime: string
  endTime: string
  delivery: ScheduleDelivery
  title: string
  teacher?: string
  room?: string
  meetingUrl?: string
  /** The event in Google Calendar; only when the student can edit it to add a meeting link. */
  eventUrl?: string
}

/** Exam dates are always planned ones: they are counted from the syllabus and can shift (#52). */
export interface ScheduleExam {
  id: string
  /** JST day, `YYYY-MM-DD`. */
  date: string
  startTime: string
  endTime: string
  title: string
  course: string
  room?: string
  /** Exam format, e.g. `筆記試験`. */
  format?: string
}

export interface ScheduleDayEvent {
  /** JST day, `YYYY-MM-DD`. */
  date: string
  title: string
}

/** Part of the academic year in which a set of courses runs (#54). */
export interface ScheduleTerm {
  /** As in the course catalog, e.g. `秋2期`. */
  term: string
  /** First and last JST day, both included, `YYYY-MM-DD`. */
  from: string
  to: string
}

/** Term a day belongs to, e.g. `秋2期`; `undefined` between two terms. */
export function findTerm(terms: readonly ScheduleTerm[], date: string): string | undefined {
  return terms.find(({ from, to }) => from <= date && date <= to)?.term
}

/** Answer of `GET /api/schedule`. */
export interface ScheduleResponse {
  /** Ordered by day and start time. */
  classes: ScheduleClass[]
  dayEvents: ScheduleDayEvent[]
  /** Terms that reach into the requested days; empty when they are not known. */
  terms: ScheduleTerm[]
  /** Some of the student's calendars could not be read, so classes may be missing. */
  incomplete: boolean
  /** Whether any selected course counts; without one there is nothing to download (#76). */
  hasSelectedCourses: boolean
}

/** `data.code` of the answers of `GET /api/schedule/export` that hold no file. */
export const ScheduleExportCode = {
  NoCourses: 'schedule_export_no_courses',
  /** No class of the selected courses until the end of the academic year. */
  Empty: 'schedule_export_empty',
} as const

/** Response header of the file, `1` when meeting links may be missing. */
export const EXPORT_INCOMPLETE_HEADER = 'x-schedule-incomplete'

/** Longest range `GET /api/schedule` accepts: a month grid of six weeks. */
export const MAX_SCHEDULE_DAYS = 42

const DAY_MS = 24 * 60 * 60 * 1000

/** Days are plain `YYYY-MM-DD` strings; the arithmetic runs in UTC, so no time zone can shift it. */
function toUtc(date: string): Date {
  return new Date(`${date}T00:00:00Z`)
}

function toDateString(value: Date): string {
  return value.toISOString().slice(0, 10)
}

/** Current JST day, regardless of the server or browser time zone. */
export function getJstToday(now: Date = new Date()): string {
  return toJst(now).date
}

/** Academic year of a day: April 1 – March 31. */
export function getAcademicYear(date: string): number {
  return Number(date.slice(0, 4)) - (date.slice(5, 7) < '04' ? 1 : 0)
}

/** `YYYY-MM` of a day. */
export function toMonth(date: string): string {
  return date.slice(0, 7)
}

export function addDays(date: string, amount: number): string {
  return toDateString(new Date(toUtc(date).getTime() + amount * DAY_MS))
}

/** Moves a day by whole months; a day the target month lacks becomes its last day. */
export function addMonths(date: string, amount: number): string {
  const source = toUtc(date)
  const year = source.getUTCFullYear()
  const month = source.getUTCMonth() + amount
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()

  return toDateString(new Date(Date.UTC(year, month, Math.min(source.getUTCDate(), lastDay))))
}

/** Day of the week, `0` (Sunday) to `6` (Saturday). */
export function getWeekday(date: string): number {
  return toUtc(date).getUTCDay()
}

/** JST day and `HH:mm` time of an instant. */
export function toJst(instant: Date): { date: string; time: string } {
  // Japan is UTC+9 all year round.
  const iso = new Date(instant.getTime() + 9 * 60 * 60 * 1000).toISOString()
  return { date: iso.slice(0, 10), time: iso.slice(11, 16) }
}

/** Whether the value is an existing day written as `YYYY-MM-DD`. */
export function isDateString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false

  const date = toUtc(value)
  // `2027-02-30` either fails to parse or rolls over to March.
  return !Number.isNaN(date.getTime()) && toDateString(date) === value
}

/** Days from `from` to `to`, both included. */
export function listDays(from: string, to: string): string[] {
  const days: string[] = []
  for (let day = from; day <= to; day = addDays(day, 1)) days.push(day)
  return days
}
