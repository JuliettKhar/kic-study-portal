import type { ScheduleResponse } from '#shared/utils/schedule'
import { toSelectedCourses } from '../utils/selected-classes'
import { readStudentSchedule } from '../utils/student-schedule'

/** `GET /api/schedule?from=YYYY-MM-DD&to=YYYY-MM-DD`: the student's classes, JST days (#52). */
export default defineEventHandler(async (event): Promise<ScheduleResponse> => {
  await requireGoogleScope(event, GoogleScope.Calendar)
  const { user } = await requireUserSession(event)

  const { from, to } = getQuery(event)
  if (
    !isDateString(from) ||
    !isDateString(to) ||
    to < from ||
    to >= addDays(from, MAX_SCHEDULE_DAYS)
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid date range',
      data: { code: 'schedule_invalid_range' },
    })
  }

  // Without the ID the shared calendar could not be told apart, and every course would show up.
  const { classCalendarId } = useRuntimeConfig(event).public
  if (!classCalendarId) {
    throw createError({ statusCode: 500, statusMessage: 'Class calendar is not configured' })
  }

  const selection = await readCourseSelection(event, user.id)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  try {
    return await readStudentSchedule(
      (url, options) => googleFetch(event, url, options),
      { from, to },
      classCalendarId,
      toSelectedCourses(selection, getCourseCatalog()),
    )
  } catch (e) {
    // Errors from `googleFetch` already carry a code for the client.
    if (isError(e)) throw e

    // The message is our own and holds no calendar data.
    console.error('[schedule] Unexpected calendar response:', e instanceof Error ? e.message : '')
    throw createError({
      statusCode: 502,
      statusMessage: 'Google is unavailable',
      data: { code: GoogleErrorCode.Unavailable },
    })
  }
})
