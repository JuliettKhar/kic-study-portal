// Explicit imports with an extension: the unit tests run this file in plain Node (`npm test`).
import { getOnlyTrack, getTimetable } from './course-selection.ts'
import type { CourseSelection } from './course-selection.ts'
import type { Course, Weekday } from './courses.ts'
import type { SchedulePeriods } from './schedule.ts'

/** Two selected courses whose usual classes take place at the same time. */
export interface CourseOverlap {
  /** In the order of the selection. */
  courses: [Course, Course]
  /** Term as in the catalog. */
  term: string
  /** Only what both have in common. */
  weekdays: Weekday[]
  periods: SchedulePeriods
}

export interface OverlapCheck {
  overlaps: CourseOverlap[]
  /** Syllabus numbers of courses whose usual timetable is not known. Not the same as no overlap. */
  unchecked: string[]
}

/**
 * Compares the usual timetables of the selected courses, each in its selected track (#75). Single
 * moved classes are not in the catalog, so they are not seen here.
 */
export function checkOverlaps(
  selection: readonly CourseSelection[],
  catalog: readonly Course[],
): OverlapCheck {
  const overlaps: CourseOverlap[] = []
  const unchecked: string[] = []
  const checked: { course: Course; term: string; weekdays: Weekday[]; periods: SchedulePeriods }[] =
    []

  for (const item of selection) {
    const course = catalog.find(({ syllabusNumber }) => syllabusNumber === item.syllabusNumber)
    const onlyTrack = course && getOnlyTrack(course)
    // The catalog can have changed since the course was saved.
    const track = onlyTrack === undefined ? item.track : onlyTrack
    const timetable = course && track ? getTimetable(course, track) : null

    if (!course?.term || !timetable) {
      unchecked.push(item.syllabusNumber)
      continue
    }

    const { term } = course
    const { weekdays, periods } = timetable
    for (const other of checked) {
      const common = {
        weekdays: other.weekdays.filter((weekday) => weekdays.includes(weekday)),
        first: Math.max(other.periods.first, periods.first),
        last: Math.min(other.periods.last, periods.last),
      }
      if (other.term !== term || common.weekdays.length === 0 || common.first > common.last)
        continue

      overlaps.push({
        courses: [other.course, course],
        term,
        weekdays: common.weekdays,
        periods: { first: common.first, last: common.last },
      })
    }
    checked.push({ course, term, weekdays, periods })
  }

  return { overlaps, unchecked }
}
