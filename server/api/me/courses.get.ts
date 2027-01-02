import type { CourseSelection } from '#shared/utils/course-selection'

/** `GET /api/me/courses`: the courses the student takes (#61). */
export default defineEventHandler(async (event): Promise<CourseSelection[]> => {
  const ownerId = await requireSelectionOwner(event)

  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return readCourseSelection(event, ownerId)
})
