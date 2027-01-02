/**
 * Validates the course catalog file (#58). It is edited by hand once a year, so it is checked
 * like any other untrusted input. Unknown fields are refused: the repository is public, and
 * meeting links or personal notes must not slip in.
 * Imports are explicit so the unit tests can run it in plain Node (`npm test`).
 */
import { WEEKDAYS } from '../../shared/utils/courses.ts'
import type { Course, CourseGuestTeacher, Weekday } from '../../shared/utils/courses.ts'
import { PERIODS } from '../../shared/utils/periods.ts'
import type { SchedulePeriods } from '../../shared/utils/schedule.ts'

/** The catalog file is invalid; the message names the record and the field. */
export class CourseCatalogError extends Error {}

/** Every field of a course; the value tells whether it must be present. */
const COURSE_FIELDS: Record<keyof Course, boolean> = {
  syllabusNumber: true,
  code: true,
  name: true,
  teacher: true,
  term: true,
  weekdaysDay: true,
  weekdaysNight: true,
  periodsDay: true,
  periodsNight: true,
  sessions: true,
  notionUrl: true,
  moodleUrl: true,
  introVideoUrl: true,
  academicYear: true,
  grading: false,
  examSessions: false,
  examFormat: false,
  guestTeachers: false,
}

const NOTION_PAGE = /^https:\/\/[a-z0-9-]+\.notion\.site\/[0-9a-f]{32}$/
const MOODLE_COURSE = /^https:\/\/moodle\.kic\.ac\.jp\/course\/view\.php\?id=\d+$/
const DRIVE_ITEM =
  /^https:\/\/drive\.google\.com\/(file\/d|drive\/folders)\/[\w-]+(\/view)?(\?[\w=&]*)?$/

/** Night classes (夜) start in this period or later, day classes (昼) before it. */
const FIRST_NIGHT_PERIOD = 5

type Fields = Record<string, unknown>

function fail(path: string, expected: string): never {
  throw new CourseCatalogError(`Invalid course catalog: ${path} must be ${expected}`)
}

function readFields(
  value: unknown,
  path: string,
  required: string[],
  optional: string[] = [],
): Fields {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return fail(path, 'an object')
  }

  for (const key of Object.keys(value)) {
    if (!required.includes(key) && !optional.includes(key)) fail(`${path}.${key}`, 'removed')
  }
  for (const key of required) {
    if (!Object.hasOwn(value, key)) fail(`${path}.${key}`, 'present')
  }
  return value as Fields
}

function readArray(value: unknown, path: string): unknown[] {
  return Array.isArray(value) ? value : fail(path, 'a list')
}

function readText(value: unknown, path: string, pattern = /\S/): string {
  if (typeof value !== 'string' || value !== value.trim() || !pattern.test(value)) {
    return fail(path, pattern.source === '\\S' ? 'a trimmed text' : `a text like ${pattern}`)
  }
  return value
}

function readNullableText(value: unknown, path: string, pattern?: RegExp): string | null {
  return value === null ? null : readText(value, path, pattern)
}

function readNumber(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    return fail(path, `a whole number from ${min} to ${max}`)
  }
  return value
}

/** Sessions of a course, in order and without repeats. */
function readSessions(value: unknown, path: string): number[] {
  const sessions = readArray(value, path).map((item) => readNumber(item, path, 1, 99))
  if (sessions.length === 0 || sessions.some((item, i) => i > 0 && item <= sessions[i - 1]!)) {
    fail(path, 'a list of session numbers in ascending order')
  }
  return sessions
}

function readWeekdays(value: unknown, path: string): Weekday[] {
  const days = readArray(value, path)
  const ordered = WEEKDAYS.filter((day) => days.includes(day))
  // Anything unknown, repeated or out of order differs from the filtered week.
  if (days.length !== ordered.length || days.some((day, i) => day !== ordered[i])) {
    fail(path, `a list of ${WEEKDAYS.join(', ')} in this order`)
  }
  return ordered
}

function readPeriods(
  value: unknown,
  path: string,
  weekdays: Weekday[],
  isNight: boolean,
): SchedulePeriods | null {
  if ((value === null) !== (weekdays.length === 0))
    fail(path, 'set exactly when there are weekdays')
  if (value === null) return null

  const fields = readFields(value, path, ['first', 'last'])
  const first = readNumber(
    fields.first,
    `${path}.first`,
    isNight ? FIRST_NIGHT_PERIOD : 1,
    isNight ? PERIODS.length : FIRST_NIGHT_PERIOD - 1,
  )
  return { first, last: readNumber(fields.last, `${path}.last`, first, PERIODS.length) }
}

function readGrading(value: unknown, path: string): Record<string, number> {
  const entries = Object.entries(readFields(value, path, [], Object.keys(Object(value)))).map(
    ([part, share]) => [part, readNumber(share, `${path}.${part}`, 1, 100)] as const,
  )
  if (entries.reduce((sum, [, share]) => sum + share, 0) !== 100) fail(path, '100 in total')

  return Object.fromEntries(entries)
}

function readGuestTeachers(value: unknown, path: string): CourseGuestTeacher[] {
  return readArray(value, path).map((item, i) => {
    const fields = readFields(item, `${path}[${i}]`, ['name', 'sessions'])
    return {
      name: readText(fields.name, `${path}[${i}].name`),
      sessions: readSessions(fields.sessions, `${path}[${i}].sessions`),
    }
  })
}

function parseCourse(value: unknown, path: string): Course {
  const keys = Object.keys(COURSE_FIELDS) as (keyof Course)[]
  const fields = readFields(
    value,
    path,
    keys.filter((key) => COURSE_FIELDS[key]),
    keys.filter((key) => !COURSE_FIELDS[key]),
  )
  const weekdaysDay = readWeekdays(fields.weekdaysDay, `${path}.weekdaysDay`)
  const weekdaysNight = readWeekdays(fields.weekdaysNight, `${path}.weekdaysNight`)

  const course: Course = {
    syllabusNumber: readNullableText(fields.syllabusNumber, `${path}.syllabusNumber`, /^\d{4}$/),
    code: readNullableText(fields.code, `${path}.code`, /^[A-Z]\d{2}$/),
    name: readText(fields.name, `${path}.name`),
    teacher: readNullableText(fields.teacher, `${path}.teacher`),
    term: readNullableText(fields.term, `${path}.term`, /^[春秋][1-3]期$/),
    weekdaysDay,
    weekdaysNight,
    periodsDay: readPeriods(fields.periodsDay, `${path}.periodsDay`, weekdaysDay, false),
    periodsNight: readPeriods(fields.periodsNight, `${path}.periodsNight`, weekdaysNight, true),
    sessions:
      fields.sessions === null ? null : readNumber(fields.sessions, `${path}.sessions`, 1, 99),
    notionUrl: readNullableText(fields.notionUrl, `${path}.notionUrl`, NOTION_PAGE),
    moodleUrl: readNullableText(fields.moodleUrl, `${path}.moodleUrl`, MOODLE_COURSE),
    introVideoUrl: readNullableText(fields.introVideoUrl, `${path}.introVideoUrl`, DRIVE_ITEM),
    academicYear: readNumber(fields.academicYear, `${path}.academicYear`, 2025, 2100),
  }

  if (fields.grading !== undefined) course.grading = readGrading(fields.grading, `${path}.grading`)
  if (fields.examSessions !== undefined) {
    course.examSessions = readSessions(fields.examSessions, `${path}.examSessions`)
  }
  if (fields.examFormat !== undefined) {
    course.examFormat = readText(fields.examFormat, `${path}.examFormat`)
  }
  if (fields.guestTeachers !== undefined) {
    course.guestTeachers = readGuestTeachers(fields.guestTeachers, `${path}.guestTeachers`)
  }
  return course
}

/** Courses are looked up by these, so a repeated value would hide a course. */
function assertUnique(courses: Course[], key: 'syllabusNumber' | 'code'): void {
  const seen = new Set<string>()
  for (const [i, course] of courses.entries()) {
    const value = course[key]
    if (value === null) continue
    if (seen.has(value)) fail(`courses[${i}].${key}`, `unique, but ${value} is repeated`)
    seen.add(value)
  }
}

export function parseCourseCatalog(payload: unknown): Course[] {
  const courses = readArray(payload, 'courses').map((item, i) => parseCourse(item, `courses[${i}]`))
  if (courses.length === 0) fail('courses', 'a list with courses')

  assertUnique(courses, 'syllabusNumber')
  assertUnique(courses, 'code')
  return courses
}
