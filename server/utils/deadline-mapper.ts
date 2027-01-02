/**
 * Maps Google Classroom payloads onto deadlines (#18).
 *
 * Google is an untrusted boundary: everything is validated here, and nothing provider-specific
 * leaves this file. Imports are explicit so the unit tests can run it in plain Node (`npm test`).
 */
import { isDeadlineCurrent } from '../../shared/utils/deadlines.ts'
import type { Deadline, DeadlinesResponse } from '../../shared/utils/deadlines.ts'
import { addDays, toJst } from '../../shared/utils/schedule.ts'
import type { GooglePage } from './google-pages.ts'

export interface ClassroomCourse {
  id: string
  name: string
}

const SUBMITTED = new Set(['TURNED_IN', 'RETURNED'])
/** `CREATED` is also a file that is attached but not turned in. */
const NOT_SUBMITTED = new Set(['NEW', 'CREATED', 'RECLAIMED_BY_STUDENT'])

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {}
}

function readString(value: unknown, key: string): string | undefined {
  const field = asRecord(value)[key]
  return typeof field === 'string' && field.trim().length > 0 ? field : undefined
}

/** One page of a Classroom list. Google leaves an empty list out, so `{}` is a valid answer. */
export function readClassroomPage(payload: unknown, key: string): GooglePage {
  const items = asRecord(payload)[key] ?? []
  if (typeof payload !== 'object' || payload === null || !Array.isArray(items)) {
    throw new Error(`Expected a Classroom list of ${key}`)
  }

  return { items, nextPageToken: readString(payload, 'nextPageToken') }
}

/** `null` when the course cannot be read. */
export function toClassroomCourse(item: unknown): ClassroomCourse | null {
  const id = readString(item, 'id')
  const name = readString(item, 'name')
  return id && name ? { id, name } : null
}

/** A whole number in the range; Google leaves out a zero, e.g. `{ hours: 15 }` is 15:00. */
function readNumber(value: unknown, key: string, min: number, max: number): number {
  const field = asRecord(value)[key] ?? 0
  if (typeof field !== 'number' || !Number.isInteger(field) || field < min || field > max) {
    throw new Error(`Invalid ${key} in a Classroom due date`)
  }
  return field
}

/** The instant an assignment is due, `null` without a due date; throws when it is malformed. */
export function readDueAt(work: unknown): Date | null {
  // Both are in UTC. Without a time Classroom takes 23:59 (its API reference, `CourseWork.dueTime`).
  const { dueDate, dueTime } = asRecord(work)
  if (dueDate === undefined || dueDate === null) return null

  const year = readNumber(dueDate, 'year', 2000, 9999)
  const month = readNumber(dueDate, 'month', 1, 12)
  const day = readNumber(dueDate, 'day', 1, 31)
  const time = dueTime ?? { hours: 23, minutes: 59 }
  const hours = readNumber(time, 'hours', 0, 23)
  const minutes = readNumber(time, 'minutes', 0, 59)

  const date = new Date(Date.UTC(year, month - 1, day, hours, minutes))
  // February 30 would roll over to March.
  if (date.getUTCDate() !== day) throw new Error('Invalid day in a Classroom due date')
  return date
}

/** JST day and time; 0:00 becomes 24:00 of the day before, so it is clear which night is meant. */
export function toDueDay(dueAt: Date): { date: string; time: string } {
  const { date, time } = toJst(dueAt)
  return time === '00:00' ? { date: addDays(date, -1), time: '24:00' } : { date, time }
}

/** Only links to Classroom itself leave the server. */
export function toClassroomUrl(url: string | undefined): string | undefined {
  if (!url || !URL.canParse(url)) return undefined
  const { protocol, host, username, password, href } = new URL(url)
  return protocol === 'https:' && host === 'classroom.google.com' && !username && !password
    ? href
    : undefined
}

/**
 * Unsubmitted assignments of one course that are ahead or recently overdue. An assignment that
 * belongs in the list but cannot be read makes it incomplete instead of being shown as not submitted.
 */
export function mapDeadlines(
  course: ClassroomCourse,
  courseWork: unknown[],
  submissions: unknown[],
  now: number,
): DeadlinesResponse {
  const states = new Map(
    submissions.map((item) => [readString(item, 'courseWorkId'), readString(item, 'state')]),
  )
  const deadlines: Deadline[] = []
  let incomplete = false

  for (const work of courseWork) {
    const id = readString(work, 'id')
    const state = id ? states.get(id) : undefined
    if (state && SUBMITTED.has(state)) continue

    let due: Date | null
    try {
      due = readDueAt(work)
    } catch {
      incomplete = true
      continue
    }
    if (!due || !isDeadlineCurrent(due.toISOString(), now)) continue

    const title = readString(work, 'title')
    if (!id || !title || !state || !NOT_SUBMITTED.has(state)) {
      incomplete = true
      continue
    }

    deadlines.push({
      // Google promises unique IDs only within a course.
      id: `${course.id}-${id}`,
      title,
      course: course.name,
      ...toDueDay(due),
      dueAt: due.toISOString(),
      isOverdue: due.getTime() <= now,
      url: toClassroomUrl(readString(work, 'alternateLink')),
    })
  }

  return { deadlines, incomplete }
}
