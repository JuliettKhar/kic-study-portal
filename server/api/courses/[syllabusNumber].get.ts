import type { Course } from '#shared/utils/courses'

/** `GET /api/courses/1290`: one course; a course code such as `M42` works too (#58). */
export default defineEventHandler(async (event): Promise<Course> => {
  await requireUserSession(event)

  const course = findCourse(getRouterParam(event, 'syllabusNumber') ?? '')
  if (!course) {
    throw createError({
      statusCode: 404,
      statusMessage: 'Course not found',
      data: { code: 'course_not_found' },
    })
  }

  return course
})
