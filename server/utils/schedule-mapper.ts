/**
 * Maps Google Calendar payloads onto the schedule model (#52).
 *
 * Google is an untrusted boundary, and event texts are written by people: everything is
 * validated here, and nothing provider-specific leaves this file.
 * Imports are explicit so the unit tests can run it in plain Node (`npm test`).
 */
import { COURSE_TERMS } from '../../shared/utils/course-selection.ts'
import { getMeetingService } from '../../shared/utils/links.ts'
import { PERIODS } from '../../shared/utils/periods.ts'
import { addDays, isDateString, listDays, toJst } from '../../shared/utils/schedule.ts'
import type {
  ScheduleClass,
  ScheduleDayEvent,
  ScheduleDelivery,
  SchedulePeriods,
  ScheduleTerm,
} from '../../shared/utils/schedule.ts'

/** Google answered with something that is not a calendar payload. */
export class CalendarPayloadError extends Error {}

export interface StudentCalendar {
  id: string
  isPrimary: boolean
  /** The student can change events, e.g. paste a meeting link into a copied class. */
  isEditable: boolean
}

export interface DateRange {
  from: string
  to: string
}

/** A class with what identifies the same session in several calendars. */
export interface ClassCandidate {
  /** Course code, day and start time. */
  key: string
  courseCode: string
  /** Tells apart two groups of one course at the same time; may be missing in a student's event. */
  syllabusNumber?: string
  /** Google's ID of the event. Not part of `item`, because it must not leave the server. */
  eventId?: string
  /** Imported from a file of the portal, so its meeting link may be an old one. */
  isExportedCopy: boolean
  item: ScheduleClass
}

/** Line in the description of every exported class, which tells the imported copy apart (#76). */
export const EXPORT_MARK = 'KIC Study Portalから書き出し / Exported from KIC Study Portal'

/** Start times vary by some minutes, so a class slightly touching a period does not take it. */
const MIN_PERIOD_OVERLAP_MIN = 30

/**
 * `1290 M42: ビジネスプロセス演習 / 二見`; the part after the colon is split separately.
 * The syllabus number may be missing in a student's own event: `M42: ビジネスプロセス演習`.
 */
const CLASS_TITLE = /^\s*(?:(\d{4})\s+)?([A-Z]\d{2})\s*[:：]\s*(.+?)\s*$/
/** All-day markers such as `秋1期`; they span weeks and are not events of a day. */
const TERM_MARKER = /^[春秋]\s*\d\s*期$/
/** Entries Google creates for its own features; they are not events the student attends. */
const IGNORED_EVENT_TYPES = new Set(['birthday', 'focusTime', 'outOfOffice', 'workingLocation'])

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function readString(value: unknown, key: string): string | undefined {
  const field = asRecord(value)[key]
  return typeof field === 'string' && field.trim().length > 0 ? field : undefined
}

/**
 * One page of a Google list response. `kind` tells a real answer from anything else, so a list
 * without `items` is an empty calendar and not a failure.
 */
export function readPage(
  payload: unknown,
  kind: string,
): { items: unknown[]; nextPageToken?: string } {
  const { items = [] } = asRecord(payload)
  if (readString(payload, 'kind') !== kind || !Array.isArray(items)) {
    throw new CalendarPayloadError(`Expected a ${kind} payload`)
  }

  return { items, nextPageToken: readString(payload, 'nextPageToken') }
}

/**
 * The student's own calendars. The shared KIC calendar holds every course, so it is never one of
 * them, even when the student subscribes to it; it is read only for the selected courses.
 */
export function toStudentCalendars(items: unknown[], sharedCalendarId: string): StudentCalendar[] {
  const calendars: StudentCalendar[] = []

  for (const item of items) {
    const id = readString(item, 'id')
    const role = readString(item, 'accessRole')

    if (!id || id.toLowerCase() === sharedCalendarId.trim().toLowerCase()) continue
    // Free/busy access shows no titles, so a class cannot be recognised.
    if (role === 'freeBusyReader') continue

    calendars.push({
      id,
      isPrimary: asRecord(item).primary === true,
      isEditable: role === 'owner' || role === 'writer',
    })
  }

  return calendars
}

/**
 * Splits `course / teacher`. A course name may contain a slash itself: `特定課題研究A/B / 二見`.
 * Without spaces a plain slash counts only before a Japanese name, so `TCP/IP` stays whole.
 */
function splitTeacher(text: string): { title: string; teacher?: string } {
  const match =
    /^(.+?)\s+[/／]\s+(.+)$/.exec(text) ?? /^(.+)(?:／|\/(?=[^ -~]))([^/／]+)$/.exec(text)
  if (!match?.[1] || !match[2]) return { title: text }

  return { title: match[1].trim(), teacher: match[2].trim() }
}

export function parseClassTitle(
  summary: string,
): { syllabusNumber?: string; courseCode: string; title: string; teacher?: string } | null {
  const match = CLASS_TITLE.exec(summary)
  if (!match?.[2] || !match[3]) return null

  return { syllabusNumber: match[1], courseCode: match[2], ...splitTeacher(match[3]) }
}

function toMinutes(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
}

/** Periods a class takes, by overlap: one event can span several (9:20–12:30 is 1–2). */
export function getPeriods(startTime: string, endTime: string): SchedulePeriods | undefined {
  const start = toMinutes(startTime)
  const end = toMinutes(endTime)

  const taken = PERIODS.filter(
    (period) =>
      Math.min(end, toMinutes(period.end)) - Math.max(start, toMinutes(period.start)) >=
      MIN_PERIOD_OVERLAP_MIN,
  )
  const first = taken[0]
  const last = taken[taken.length - 1]

  return first && last ? { first: first.number, last: last.number } : undefined
}

function removeUrls(text: string): string {
  return text.replace(/https?:\/\/\S+/g, ' ').trim()
}

/** Meeting services named as the place, e.g. `Zoom`; they are not rooms. */
const SERVICE_NAME = /\b(zoom|google\s*meet|meet|(microsoft\s*)?teams)\b/gi

/**
 * Delivery is free text in `location`, in older events in `description`. A teacher's own
 * calendar may not say "online", so a meeting link counts too unless the class is in person only.
 */
export function getDelivery(
  location = '',
  description = '',
  hasMeetingLink = false,
): ScheduleDelivery {
  const place = removeUrls(location)
  const text = (place || removeUrls(description)).normalize('NFKC').toLowerCase()

  if (/in person only|対面のみ/.test(text)) return 'classroom'
  // Online-only classes often have no place at all.
  if (!text) return 'online'

  const isOnline =
    hasMeetingLink || /online|オンライン/.test(text) || text.search(SERVICE_NAME) >= 0
  if (!isOnline) return place ? 'classroom' : 'online'

  const hasPlace = /class\s*room|same time|対面|教室/.test(text) || Boolean(getRoom(location))
  return hasPlace ? 'hybrid' : 'online'
}

/** `Class room A &online at same time, 神戸情報大学院大学-3-Class Room A (40)` → `Class Room A`. */
export function getRoom(location = '', description = ''): string | undefined {
  const source = removeUrls(location) || removeUrls(description)
  const room = /class\s*room\s+([a-z]|\d+)\b/i.exec(source.normalize('NFKC'))
  if (room?.[1]) return `Class Room ${room[1].toUpperCase()}`

  // A description is free text, so only `location` may name another kind of room.
  const [place = ''] = removeUrls(location).split(/[,、]/)
  const name = place
    .replace(/[(（][^)）]*[)）]/g, '')
    .replace(SERVICE_NAME, '')
    .replace(/[&/／+・]?\s*(online|オンライン)(\s+(only|at same time))?/gi, '')
    .replace(/^[\s&/／+・]+|[\s&/／+・]+$/g, '')

  return name || undefined
}

/** Zoom help pages and recordings share the domain with meetings, which open at these paths. */
const MEETING_PAGE = /^https:\/\/(meet\.google\.com\/|[^/]+\/(j|w|s|my|wc)\/)/

/**
 * First link to a known meeting service, in the order of #52; other links are dropped.
 * A link that opens a meeting wins over other pages of the same service.
 */
export function getMeetingUrl(event: unknown): string | undefined {
  const { entryPoints } = asRecord(asRecord(event).conferenceData)
  const videoLinks = (Array.isArray(entryPoints) ? entryPoints : [])
    .filter((entry) => readString(entry, 'entryPointType') === 'video')
    .map((entry) => readString(entry, 'uri'))
  const textLinks = [readString(event, 'location'), readString(event, 'description')].flatMap(
    (text) =>
      // Japanese text often follows a link without a space: stop at the first non-ASCII character.
      (text?.match(/https:\/\/[!#-&(-;=?-~]+/g) ?? []).map((url) =>
        // Descriptions can be HTML.
        url.replaceAll('&amp;', '&').replace(/[).,;]+$/, ''),
      ),
  )

  const links = [readString(event, 'hangoutLink'), ...videoLinks, ...textLinks].filter(
    (url) => url !== undefined && getMeetingService(url) !== null,
  )
  return links.find((url) => url !== undefined && MEETING_PAGE.test(url)) ?? links[0]
}

/** Only Google's own pages: the link is shown as "open the event in Google Calendar". */
function getEventUrl(event: unknown): string | undefined {
  const link = readString(event, 'htmlLink')
  return link && /^https:\/\/(www|calendar)\.google\.com\//.test(link) ? link : undefined
}

function readInstant(event: unknown, key: 'start' | 'end'): Date | undefined {
  const value = readString(asRecord(event)[key], 'dateTime')
  const instant = value ? new Date(value) : undefined
  return instant && !Number.isNaN(instant.getTime()) ? instant : undefined
}

function toClass(event: unknown, calendar: StudentCalendar): ClassCandidate | null {
  const course = parseClassTitle(readString(event, 'summary') ?? '')
  const startsAt = readInstant(event, 'start')
  const endsAt = readInstant(event, 'end')
  // Without the number a title is less certain, and a teacher's `B12: ...` may be private.
  if (!course || (!course.syllabusNumber && !calendar.isEditable)) return null
  if (!startsAt || !endsAt || endsAt <= startsAt) return null

  const start = toJst(startsAt)
  const end = toJst(endsAt)
  // A class never runs past midnight; such an event is a mistake, not a period range.
  if (start.date !== end.date) return null

  const location = readString(event, 'location')
  const description = readString(event, 'description')
  const meetingUrl = getMeetingUrl(event)
  const delivery = getDelivery(location, description, meetingUrl !== undefined)
  const session = `${start.date}-${start.time}`

  return {
    key: `${course.courseCode}-${session}`,
    courseCode: course.courseCode,
    syllabusNumber: course.syllabusNumber,
    eventId: readString(event, 'id'),
    isExportedCopy: description?.includes(EXPORT_MARK) ?? false,
    item: {
      id: `${course.syllabusNumber ?? course.courseCode}-${session}`,
      date: start.date,
      periods: getPeriods(start.time, end.time),
      startTime: start.time,
      endTime: end.time,
      delivery,
      title: course.title,
      teacher: course.teacher,
      room: delivery === 'online' ? undefined : getRoom(location, description),
      meetingUrl,
      eventUrl: calendar.isEditable ? getEventUrl(event) : undefined,
    },
  }
}

/** First and last day of an event; Google's all-day `end.date` is the day after the last one. */
function readDays(event: unknown): DateRange | null {
  const from = readString(asRecord(event).start, 'date')
  const end = readString(asRecord(event).end, 'date')
  if (isDateString(from)) return { from, to: isDateString(end) ? addDays(end, -1) : from }

  const startsAt = readInstant(event, 'start')
  const endsAt = readInstant(event, 'end')
  if (!startsAt || !endsAt) return null

  // An event ending at midnight does not reach into the next day.
  const lastMoment = new Date(Math.max(startsAt.getTime(), endsAt.getTime() - 1))
  return { from: toJst(startsAt).date, to: toJst(lastMoment).date }
}

function toDayEvents(event: unknown, range: DateRange): ScheduleDayEvent[] {
  const title = readString(event, 'summary')?.trim()
  const days = readDays(event)
  if (!title || !days || TERM_MARKER.test(title)) return []

  const from = days.from > range.from ? days.from : range.from
  const to = days.to < range.to ? days.to : range.to
  return listDays(from, to).map((date) => ({ date, title }))
}

/** Classes of one calendar and, for the student's primary calendar only, their other events. */
export function mapEvents(
  events: unknown[],
  calendar: StudentCalendar,
  range: DateRange,
): { classes: ClassCandidate[]; dayEvents: ScheduleDayEvent[] } {
  const classes: ClassCandidate[] = []
  const dayEvents: ScheduleDayEvent[] = []

  for (const event of events) {
    if (readString(event, 'status') === 'cancelled') continue
    if (IGNORED_EVENT_TYPES.has(readString(event, 'eventType') ?? 'default')) continue

    const candidate = toClass(event, calendar)

    if (candidate) {
      if (candidate.item.date >= range.from && candidate.item.date <= range.to) {
        classes.push(candidate)
      }
    } else if (calendar.isPrimary) {
      // Other calendars may be a teacher's: their private events must not show up.
      dayEvents.push(...toDayEvents(event, range))
    }
  }

  return { classes, dayEvents }
}

/** The all-day term markers, e.g. `秋2期`, and nothing else of a calendar. */
export function readTerms(events: unknown[]): ScheduleTerm[] {
  return events.flatMap((event) => {
    if (readString(event, 'status') === 'cancelled') return []

    const title = readString(event, 'summary')?.normalize('NFKC').replace(/\s/g, '')
    const term = COURSE_TERMS.find(({ value }) => value === title)?.value
    const isAllDay = isDateString(readString(asRecord(event).start, 'date'))
    const days = readDays(event)

    return term && isAllDay && days ? [{ term, ...days }] : []
  })
}

/**
 * Research presentations of the school, e.g. `特定課題研究A 成果発表会`: the only events of the
 * shared calendar, besides classes and terms, that students get. The title says whom they are for.
 */
export function readPresentations(events: unknown[], range: DateRange): ScheduleDayEvent[] {
  return events
    .filter((event) => {
      const title = readString(event, 'summary')?.normalize('NFKC') ?? ''
      return (
        title.includes('発表会') &&
        !parseClassTitle(title) &&
        readString(event, 'status') !== 'cancelled'
      )
    })
    .flatMap((event) => toDayEvents(event, range))
}

/** Adds shared events once per day and title, unless the student has a copy. Own ones all stay. */
export function mergeDayEvents(
  own: ScheduleDayEvent[],
  shared: ScheduleDayEvent[],
): ScheduleDayEvent[] {
  const merged = [...own]
  for (const event of shared) {
    const isKnown = merged.some(({ date, title }) => date === event.date && title === event.title)
    if (!isKnown) merged.push(event)
  }
  return merged
}

/**
 * How useful a duplicate is: a meeting link first, then an event that is not an exported copy, then
 * one the student can edit.
 */
function getWeight({ item, isExportedCopy }: ClassCandidate): number {
  return (item.meetingUrl ? 4 : 0) + (isExportedCopy ? 0 : 2) + (item.eventUrl ? 1 : 0)
}

function isSameSession(a: ClassCandidate, b: ClassCandidate): boolean {
  const hasOtherNumber =
    a.syllabusNumber && b.syllabusNumber && a.syllabusNumber !== b.syllabusNumber
  return a.key === b.key && !hasOtherNumber
}

/** One entry per session when a class is both copied and subscribed to, ordered by time. */
export function mergeCandidates(candidates: ClassCandidate[]): ClassCandidate[] {
  const sessions: ClassCandidate[] = []

  for (const candidate of candidates) {
    const known = sessions.find((session) => isSameSession(session, candidate))

    if (!known) {
      sessions.push({ ...candidate })
      continue
    }
    known.syllabusNumber ??= candidate.syllabusNumber
    if (getWeight(candidate) > getWeight(known)) {
      known.item = candidate.item
      known.isExportedCopy = candidate.isExportedCopy
    }
  }

  return sessions.sort(({ item: a }, { item: b }) =>
    `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`),
  )
}

export function mergeClasses(candidates: ClassCandidate[]): ScheduleClass[] {
  return mergeCandidates(candidates).map(({ item }) => item)
}
