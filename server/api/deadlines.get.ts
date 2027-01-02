import type { DeadlinesResponse } from '#shared/utils/deadlines'
import { readStudentDeadlines } from '../utils/student-deadlines'

/** `GET /api/deadlines`: the student's unsubmitted Google Classroom assignments (#18). */
export default defineEventHandler(async (event): Promise<DeadlinesResponse> => {
  await requireSelectionOwner(event)
  await requireGoogleScope(event, GoogleScope.ClassroomCourses)
  await requireGoogleScope(event, GoogleScope.ClassroomCourseWork)
  await requireGoogleScope(event, GoogleScope.ClassroomSubmissions)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  try {
    return await readStudentDeadlines(
      (url, options) => googleFetch(event, url, options),
      Date.now(),
    )
  } catch (e) {
    // Errors from `googleFetch` already carry a code for the client.
    if (isError(e)) throw e

    // The message is our own and holds no Classroom data.
    console.error('[deadlines] Unexpected Classroom response:', e instanceof Error ? e.message : '')
    throw createError({
      statusCode: 502,
      statusMessage: 'Google is unavailable',
      data: { code: GoogleErrorCode.Unavailable },
    })
  }
})
