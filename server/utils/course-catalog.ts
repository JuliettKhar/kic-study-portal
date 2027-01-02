/**
 * The only way to read the course catalog (ADR-0006), so its source can move to a database
 * or Moodle without touching the callers.
 */
import type { Course } from '../../shared/utils/courses.ts'
import data from '../data/kic-courses.json' with { type: 'json' }
import { parseCourseCatalog } from './course-parser.ts'

let catalog: readonly Course[] | undefined

/** Every course; throws when the catalog file is invalid. */
export function getCourseCatalog(): readonly Course[] {
  catalog ??= parseCourseCatalog(data)
  return catalog
}

/** Finds a course by syllabus number, falling back to the course code. */
export function findCourse(key: string, courses = getCourseCatalog()): Course | undefined {
  return (
    courses.find((course) => course.syllabusNumber === key) ??
    courses.find((course) => course.code === key)
  )
}
