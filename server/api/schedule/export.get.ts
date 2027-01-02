import { getExportRange, writeScheduleFile } from '../../utils/schedule-export'
import { toSelectedCourses } from '../../utils/selected-classes'
import { readSelectedClasses } from '../../utils/student-schedule'

/**
 * `GET /api/schedule/export`: the classes of the selected courses, from today (JST) to March 31, as
 * an `.ics` file (#76). The days are set here, so the limit of `/api/schedule` does not apply.
 */
export default defineEventHandler(async (event): Promise<string> => {
  await requireGoogleScope(event, GoogleScope.Calendar)
  // The file must not hold the classes of another student who has signed in since.
  const ownerId = await requireSelectionOwner(event)
  const classCalendarId = getClassCalendarId(event)
  setResponseHeader(event, 'Cache-Control', 'private, no-store')

  const courses = toSelectedCourses(await readCourseSelection(event, ownerId), getCourseCatalog())
  if (courses.length === 0) {
    throw createError({
      statusCode: 409,
      statusMessage: 'No courses selected',
      data: { code: ScheduleExportCode.NoCourses },
    })
  }

  const now = new Date()
  const today = getJstToday(now)

  try {
    const { classes, incomplete } = await readSelectedClasses(
      (url, options) => googleFetch(event, url, options),
      getExportRange(today),
      classCalendarId,
      courses,
    )
    if (classes.length === 0) {
      throw createError({
        statusCode: 404,
        statusMessage: 'No classes left this academic year',
        data: { code: ScheduleExportCode.Empty },
      })
    }

    const file = await writeScheduleFile(classes, now)
    setResponseHeaders(event, {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="kic-schedule-${today}.ics"`,
      ...(incomplete && { [EXPORT_INCOMPLETE_HEADER]: '1' }),
    })
    return file
  } catch (e) {
    throw toScheduleError(e)
  }
})
