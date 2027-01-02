import type { SchedulePeriods } from './schedule.ts'

/** In week order. */
export const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const
export type Weekday = (typeof WEEKDAYS)[number]

/**
 * A course of the KIC catalog (#58). `null` means "not known".
 * Weekdays and periods describe the usual timetable and are for display only: whether a class
 * on the schedule is a day or a night one follows from the time of its event.
 */
export interface Course {
  /** Number at the start of a calendar event title, e.g. `1290`. */
  syllabusNumber: string | null
  /** Course code, e.g. `M42`. */
  code: string | null
  name: string
  teacher: string | null
  /** E.g. `春1期`. */
  term: string | null
  /** Days of the day track (昼); empty when the course has none or they are not known. */
  weekdaysDay: Weekday[]
  /** Days of the night track (夜). */
  weekdaysNight: Weekday[]
  /** Set exactly when the track has weekdays. */
  periodsDay: SchedulePeriods | null
  periodsNight: SchedulePeriods | null
  /** Number of sessions. */
  sessions: number | null
  /** Page that shows the syllabus. */
  notionUrl: string | null
  moodleUrl: string | null
  introVideoUrl: string | null
  /** Academic year (April 1 – March 31) the timetable was last checked for. */
  academicYear: number

  // From the syllabus PDFs; absent until they are extracted and checked.
  /** Share of each part in percent, 100 in total. */
  grading?: Record<string, number>
  examSessions?: number[]
  /** E.g. `レポート`. */
  examFormat?: string
  guestTeachers?: CourseGuestTeacher[]
}

export interface CourseGuestTeacher {
  name: string
  sessions: number[]
}
