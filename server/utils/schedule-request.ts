/** What the two schedule endpoints do around `student-schedule.ts`. */
import type { H3Event } from 'h3'

/** Without the ID the shared calendar could not be told apart, and every course would show up. */
export function getClassCalendarId(event: H3Event): string {
  const { classCalendarId } = useRuntimeConfig(event).public
  if (!classCalendarId) {
    throw createError({ statusCode: 500, statusMessage: 'Class calendar is not configured' })
  }
  return classCalendarId
}

export function toScheduleError(e: unknown) {
  // Errors from `googleFetch` already carry a code for the client.
  if (isError(e)) return e

  // The message is our own and holds no calendar data.
  console.error('[schedule] Unexpected calendar response:', e instanceof Error ? e.message : '')
  return createError({
    statusCode: 502,
    statusMessage: 'Google is unavailable',
    data: { code: GoogleErrorCode.Unavailable },
  })
}
