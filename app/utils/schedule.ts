/** `hybrid` runs in a classroom and online at the same time. */
export type ScheduleDelivery = 'online' | 'classroom' | 'hybrid'

/** Loading state of one data source, so a failing source does not hide the others. */
export type ScheduleStatus = 'ready' | 'loading' | 'error'

export interface ScheduleClass {
  id: string
  /** JST day, `YYYY-MM-DD`. */
  date: string
  /** First and last period; equal for a single-period class. Absent outside the period table. */
  periods?: { first: number; last: number }
  /** JST time, `HH:mm`. */
  startTime: string
  endTime: string
  delivery: ScheduleDelivery
  title: string
  teacher?: string
  room?: string
  meetingUrl?: string
  /** The event in Google Calendar, where the student can add a missing meeting link. */
  eventUrl?: string
}

export interface ScheduleDeadline {
  id: string
  /** JST day, `YYYY-MM-DD`. */
  date: string
  title: string
  course: string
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

/** What the calendar shows for one day. */
export interface CalendarDaySummary {
  classes: number
  deadlines: number
  exams: number
  /** All-day events, e.g. a sports day. */
  labels: string[]
}

const JST = 'Asia/Tokyo'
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
  // Japan is UTC+9 all year round.
  return toDateString(new Date(now.getTime() + 9 * 60 * 60 * 1000))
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

/** Parses an external link; anything but `https:` is rejected, e.g. `javascript:` from event text. */
function parseHttpsUrl(url: string): URL | null {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' ? parsed : null
  } catch {
    return null
  }
}

/** Returns the link when it is safe to render, otherwise `null`. */
export function toSafeLink(url: string | undefined): string | null {
  return url && parseHttpsUrl(url) ? url : null
}

/** Name of the meeting service behind a link, or `null` when it is not a known one. */
export function getMeetingService(url: string): string | null {
  const hostname = parseHttpsUrl(url)?.hostname

  if (hostname === 'meet.google.com') return 'Google Meet'
  if (hostname === 'zoom.us' || hostname?.endsWith('.zoom.us')) return 'Zoom'

  return null
}
