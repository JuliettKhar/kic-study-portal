import type { CourseSelection } from '#shared/utils/course-selection'

/** `PUT /api/me/courses`: replaces the selection and returns what was stored (#61). */
export default defineEventHandler(async (event): Promise<CourseSelection[]> => {
  const ownerId = await requireSelectionOwner(event)

  const stored = await readCourseSelection(event, ownerId)
  // A body that is not JSON is as invalid as a wrong one, and gets the same code.
  const body: unknown = await readBody(event).catch(() => null)
  const courses = parseSelection(body, getCourseCatalog(), stored)
  if (!courses) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid course selection',
      data: { code: INVALID_SELECTION_CODE },
    })
  }

  await writeCourseSelection(event, ownerId, courses)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return courses
})
