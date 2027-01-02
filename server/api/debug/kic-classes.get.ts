/**
 * Development-only export of the shared KIC class calendar, to check the days and periods of the
 * course catalog once a year (README, "Updating the course catalog"); 404 in any other build.
 * Title, start and end only. The browser downloads the answer as a file; do not commit it.
 *
 *   ?year=2026     academic year, April 1 – March 31; the current one by default
 */
import { readPage } from '../../utils/schedule-mapper'

/** Far above one year of classes; stops a response that never ends its pages. */
const MAX_PAGES = 20

function getAcademicYear(): number {
  const today = getJstToday()
  return Number(today.slice(0, 4)) - (today.slice(5, 7) < '04' ? 1 : 0)
}

export default defineEventHandler(async (event) => {
  // Statically false in production builds, so the rest of the handler is dropped.
  if (!import.meta.dev) {
    throw createError({ statusCode: 404 })
  }

  await requireGoogleScope(event, GoogleScope.Calendar)

  const { year: requested = String(getAcademicYear()) } = getQuery(event)
  if (typeof requested !== 'string' || !/^20\d{2}$/.test(requested)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid year' })
  }
  const year = Number(requested)

  const { classCalendarId } = useRuntimeConfig(event).public
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(classCalendarId)}/events`
  const classes: unknown[] = []
  let pageToken: string | undefined

  for (let page = 0; page < MAX_PAGES; page++) {
    const { items, nextPageToken } = readPage(
      await googleFetch(event, url, {
        query: {
          timeMin: `${year}-04-01T00:00:00+09:00`,
          timeMax: `${year + 1}-04-01T00:00:00+09:00`,
          timeZone: 'Asia/Tokyo',
          singleEvents: true,
          orderBy: 'startTime',
          maxResults: 2500,
          pageToken,
          // No descriptions, links or attendees.
          fields: 'kind,nextPageToken,items(summary,start(date,dateTime),end(date,dateTime))',
        },
      }),
      'calendar#events',
    )
    classes.push(...items)

    if (!nextPageToken) {
      setResponseHeader(event, 'Cache-Control', 'private, no-store')
      setResponseHeader(
        event,
        'Content-Disposition',
        `attachment; filename="kic-calendar-${year}.json"`,
      )
      return classes.map((item) => {
        const { summary, start, end } = item as Record<string, unknown>
        return { title: summary, start, end }
      })
    }
    pageToken = nextPageToken
  }

  throw createError({ statusCode: 502, statusMessage: 'Too many calendar pages' })
})
