/**
 * Rules for a student's course selection, free of Nuxt imports for the unit tests (`npm test`).
 * Where the selection is kept is decided in `course-selection-store.ts` only.
 */
import { getOnlyTrack } from '../../shared/utils/course-selection.ts'
import type { CourseSelection } from '../../shared/utils/course-selection.ts'
import type { Course } from '../../shared/utils/courses.ts'

/** Above the whole catalog, and still within the 4 KB a browser accepts for a cookie (ADR-0007). */
export const MAX_SELECTED_COURSES = 50

/** What is stored: a selection belongs to one student and one academic year. */
export interface StoredSelection {
  ownerId: string
  academicYear: number
  courses: CourseSelection[]
}

function toSelection(value: unknown): CourseSelection | null {
  if (typeof value !== 'object' || value === null) return null

  const { syllabusNumber, track } = value as Record<string, unknown>
  if (typeof syllabusNumber !== 'string' || !/^\d{4}$/.test(syllabusNumber)) return null
  if (track !== 'day' && track !== 'night' && track !== null) return null

  return { syllabusNumber, track }
}

/** A list of well-formed entries without duplicates; the catalog is not consulted. */
function toSelections(value: unknown): CourseSelection[] | null {
  if (!Array.isArray(value) || value.length > MAX_SELECTED_COURSES) return null

  const courses = value.map(toSelection).filter((item) => item !== null)
  const numbers = new Set(courses.map((item) => item.syllabusNumber))
  return numbers.size === value.length ? courses : null
}

function isOffered({ syllabusNumber, track }: CourseSelection, catalog: readonly Course[]) {
  const course = catalog.find((item) => item.syllabusNumber === syllabusNumber)
  if (!course) return false

  const onlyTrack = getOnlyTrack(course)
  return onlyTrack === undefined ? track !== null : track === onlyTrack
}

/**
 * Checks a selection sent by the browser; `null` when it cannot be stored. An entry that is
 * already stored stays valid after the catalog changed, so an old course never blocks saving.
 */
export function parseSelection(
  body: unknown,
  catalog: readonly Course[],
  stored: readonly CourseSelection[],
): CourseSelection[] | null {
  const courses = toSelections(body)
  const isValid = courses?.every(
    (item) =>
      isOffered(item, catalog) ||
      stored.some(
        (known) => known.syllabusNumber === item.syllabusNumber && known.track === item.track,
      ),
  )
  return courses && isValid ? courses : null
}

/** The stored courses, if they belong to this student and this academic year. */
export function readStoredSelection(
  value: unknown,
  ownerId: string,
  academicYear: number,
): CourseSelection[] {
  if (typeof value !== 'object' || value === null) return []

  const stored = value as Record<string, unknown>
  if (stored.ownerId !== ownerId || stored.academicYear !== academicYear) return []
  return toSelections(stored.courses) ?? []
}
