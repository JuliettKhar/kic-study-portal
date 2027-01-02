import type { CourseSelection } from '#shared/utils/course-selection'

/**
 * `PUT /api/me/courses`: replaces the selection and returns what was stored (#61).
 * `x-selection-owner` names the student the page was opened for. A tab that one student left open
 * sends the cookies of the next one, and must not store its courses for them.
 */
export default defineEventHandler(async (event): Promise<CourseSelection[]> => {
  const { user } = await requireUserSession(event)
  if (getHeader(event, SELECTION_OWNER_HEADER) !== user.id) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Another account is signed in',
      data: { code: ACCOUNT_CHANGED_CODE },
    })
  }

  const stored = await readCourseSelection(event, user.id)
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

  await writeCourseSelection(event, user.id, courses)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')
  return courses
})
