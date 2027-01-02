/**
 * Classes of the courses the student selected: the shared KIC calendar decides when and where
 * they take place, other calendars add only the meeting link (#52, ADR-0005).
 */
import { getOnlyTrack } from '../../shared/utils/course-selection.ts'
import type { CourseSelection, CourseTrack } from '../../shared/utils/course-selection.ts'
import type { Course } from '../../shared/utils/courses.ts'
import type { ClassCandidate } from './schedule-mapper.ts'

/** A selected course with what the catalog knows about it. */
export interface SelectedCourse {
  syllabusNumber: string
  code: string | null
  /** `null` shows every class: a course with one track can have single classes at other times. */
  track: CourseTrack | null
  /** The catalog knows days for the course, so its classes are expected in the shared calendar. */
  hasTimetable: boolean
}

/** Night classes start with period 5; the school calendar of 2026 has no exception. */
const NIGHT_START = '16:50'

/**
 * Left out, so that they count as not selected: a course that is no longer in the catalog, and one
 * that got both tracks after it was saved without any, until the student chooses.
 */
export function toSelectedCourses(
  selection: readonly CourseSelection[],
  catalog: readonly Course[],
): SelectedCourse[] {
  return selection.flatMap(({ syllabusNumber, track }) => {
    const course = catalog.find((item) => item.syllabusNumber === syllabusNumber)
    if (!course) return []

    const onlyTrack = getOnlyTrack(course)
    if (onlyTrack === undefined && track === null) return []

    return [
      {
        syllabusNumber,
        code: course.code,
        track: onlyTrack === undefined ? track : null,
        hasTimetable: onlyTrack !== null,
      },
    ]
  })
}

function getTrack({ item }: ClassCandidate): CourseTrack {
  return item.startTime >= NIGHT_START ? 'night' : 'day'
}

function hasBothTracks(classes: ClassCandidate[]): boolean {
  return new Set(classes.map(getTrack)).size > 1
}

/** The syllabus number may be missing in a student's own event; the code then identifies it. */
function isOfCourse(candidate: ClassCandidate, course: SelectedCourse): boolean {
  return candidate.syllabusNumber
    ? candidate.syllabusNumber === course.syllabusNumber
    : candidate.courseCode === course.code
}

/** Adds the links of the student's events of the same course and day to a shared class. */
function addLinks(
  session: ClassCandidate,
  sharedOfCourse: ClassCandidate[],
  ownOfCourse: ClassCandidate[],
): ClassCandidate {
  const isSameDay = ({ item }: ClassCandidate) => item.date === session.item.date
  const ownOfDay = ownOfCourse.filter(isSameDay)
  // With day and night classes on one day, a link may belong to the other one. Otherwise the
  // time does not matter: the copy of a moved class still has the old one.
  const mayBeOther = hasBothTracks(sharedOfCourse.filter(isSameDay)) || hasBothTracks(ownOfDay)
  const matches = ownOfDay
    .filter((own) => !mayBeOther || getTrack(own) === getTrack(session))
    .sort(
      (a, b) =>
        Number(b.item.startTime === session.item.startTime) -
        Number(a.item.startTime === session.item.startTime),
    )
  const findLink = (isExportedCopy: boolean) =>
    matches.find((own) => own.item.meetingUrl && own.isExportedCopy === isExportedCopy)?.item
      .meetingUrl

  return {
    ...session,
    item: {
      ...session.item,
      // An exported copy comes last: its link is from the day of the download and may be outdated.
      meetingUrl: findLink(false) ?? session.item.meetingUrl ?? findLink(true),
      // Where the student can add a link that is still missing.
      eventUrl: matches.find(({ item }) => item.eventUrl)?.item.eventUrl,
    },
  }
}

/**
 * Splits off the classes of the selected courses. The shared calendar holds every course and
 * therefore only ever passes through the filter here. Call it only when that calendar was read:
 * without it, nothing may be concluded from a missing class.
 */
export function selectClasses(
  own: ClassCandidate[],
  shared: ClassCandidate[],
  courses: readonly SelectedCourse[],
): {
  /** From the shared calendar, with the links of the student's events. */
  selected: ClassCandidate[]
  /** The student's own events that are classes of their own. */
  others: ClassCandidate[]
} {
  let others = own
  const selected: ClassCandidate[] = []

  for (const course of courses) {
    const sharedOfCourse = shared.filter((item) => item.syllabusNumber === course.syllabusNumber)
    // The school does not publish classes of such a course, so the student's events are all there is.
    if (!course.hasTimetable && sharedOfCourse.length === 0) continue

    const ownOfCourse = others.filter((item) => isOfCourse(item, course))
    others = others.filter((item) => !isOfCourse(item, course))
    selected.push(
      ...sharedOfCourse
        .filter((item) => !course.track || getTrack(item) === course.track)
        .map((item) => addLinks(item, sharedOfCourse, ownOfCourse)),
    )
  }

  return { selected, others }
}
