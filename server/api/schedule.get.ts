import type { ScheduleResponse } from '#shared/utils/schedule'
import { toSelectedCourses } from '../utils/selected-classes'
import { readStudentSchedule } from '../utils/student-schedule'

/** `GET /api/schedule?from=YYYY-MM-DD&to=YYYY-MM-DD`: the student's classes, JST days (#52). */
export default defineEventHandler(async (event): Promise<ScheduleResponse> => {
  const ownerId = await requireSelectionOwner(event)
  await requireGoogleScope(event, GoogleScope.Calendar)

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

  const classCalendarId = getClassCalendarId(event)
  const selection = await readCourseSelection(event, ownerId)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  try {
    return await readStudentSchedule(
      (url, options) => googleFetch(event, url, options),
      { from, to },
      classCalendarId,
      toSelectedCourses(selection, getCourseCatalog()),
    )
  } catch (e) {
    throw toScheduleError(e)
  }
})
