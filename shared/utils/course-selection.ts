// Explicit imports with an extension: the unit tests run this file in plain Node (`npm test`).
import type { Course, Weekday } from './courses.ts'
import { PERIODS } from './periods.ts'
import type { SchedulePeriods } from './schedule.ts'

/** Day (昼) and night (夜) classes of the same course. */
export type CourseTrack = 'day' | 'night'

/** One course the student takes. */
export interface CourseSelection {
  /** The key: names can change, so a course without a number cannot be selected. */
  syllabusNumber: string
  /** `null` when the catalog knows no timetable for the course, so there is nothing to choose. */
  track: CourseTrack | null
}

/** `data.code` of the 400 answer when a selection cannot be stored. */
export const INVALID_SELECTION_CODE = 'courses_invalid_selection'

/** `data.code` of the 409 answer when another student has signed in since the page was opened. */
export const ACCOUNT_CHANGED_CODE = 'courses_account_changed'

/** Request header of `/api/me/courses`: the ID of the student the page was opened for. */
export const SELECTION_OWNER_HEADER = 'x-selection-owner'

export interface CourseTimetable {
  weekdays: Weekday[]
  periods: SchedulePeriods
  /** JST time, `HH:mm`. */
  startTime: string
  endTime: string
}

/** Terms of an academic year in order; `key` is the message key under `courses.terms`. */
export const COURSE_TERMS = [
  { value: '春1期', key: 'spring1' },
  { value: '春2期', key: 'spring2' },
  { value: '春3期', key: 'spring3' },
  { value: '秋1期', key: 'autumn1' },
  { value: '秋2期', key: 'autumn2' },
  { value: '秋3期', key: 'autumn3' },
] as const

/** Extracurricular events: in the catalog, but not a course. Only the name tells them apart (#60). */
const NOT_A_COURSE = '課外イベント'

export function listCourses(catalog: readonly Course[]): Course[] {
  return catalog.filter((course) => course.name !== NOT_A_COURSE)
}

/** When the classes of one track take place; `null` when the course does not have the track. */
export function getTimetable(course: Course, track: CourseTrack): CourseTimetable | null {
  const weekdays = track === 'day' ? course.weekdaysDay : course.weekdaysNight
  const periods = track === 'day' ? course.periodsDay : course.periodsNight
  const first = PERIODS.find(({ number }) => number === periods?.first)
  const last = PERIODS.find(({ number }) => number === periods?.last)
  if (weekdays.length === 0 || !periods || !first || !last) return null

  return { weekdays, periods, startTime: first.start, endTime: last.end }
}

/** Tracks the course offers; empty when its timetable is not set. */
export function getTracks(course: Course): CourseTrack[] {
  return (['day', 'night'] as const).filter((track) => getTimetable(course, track) !== null)
}

/** The track that needs no choice. `undefined`: the course has both, and the student chooses. */
export function getOnlyTrack(course: Course): CourseTrack | null | undefined {
  const tracks = getTracks(course)
  return tracks.length > 1 ? undefined : (tracks[0] ?? null)
}

// Full-width input such as `Ｍ４２` finds the same courses.
function normalize(text: string): string {
  return text.normalize('NFKC').toLowerCase()
}

export interface CourseFilter {
  /** Words looked up in the syllabus number, the code and the name; all of them must match. */
  query: string
  track: CourseTrack | 'all'
  /** Term as in the catalog, or `all`. */
  term: string
}

export function filterCourses(courses: Course[], { query, track, term }: CourseFilter): Course[] {
  const words = normalize(query).split(/\s+/).filter(Boolean)

  return courses.filter((course) => {
    if (track !== 'all' && !getTracks(course).includes(track)) return false
    if (term !== 'all' && course.term !== term) return false

    const text = normalize([course.syllabusNumber, course.code, course.name].join(' '))
    return words.every((word) => text.includes(word))
  })
}

/** Whether both hold the same courses and tracks; the order does not matter. */
export function isSameSelection(a: CourseSelection[], b: CourseSelection[]): boolean {
  const tracks = new Map(b.map((item) => [item.syllabusNumber, item.track]))
  return a.length === b.length && a.every((item) => tracks.get(item.syllabusNumber) === item.track)
}
