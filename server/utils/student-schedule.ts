/**
 * Reads the student's schedule from their own Google calendars and, for the courses they
 * selected, from the shared KIC calendar (ADR-0005).
 * The Google call is a parameter, so the unit tests run this file without Nitro or a network.
 */
import type { ScheduleResponse } from '../../shared/utils/schedule.ts'
import { addDays } from '../../shared/utils/schedule.ts'
import { mapEvents, mergeClasses, readPage, toStudentCalendars } from './schedule-mapper.ts'
import type { DateRange, StudentCalendar } from './schedule-mapper.ts'
import { applySelection } from './selected-classes.ts'
import type { SelectedCourse } from './selected-classes.ts'

type Query = Record<string, string | number | boolean | undefined>
export type FetchGoogle = (url: string, options: { query: Query }) => Promise<unknown>

const CALENDAR_API = 'https://www.googleapis.com/calendar/v3'
/** Far above any real calendar; stops a response that never ends its pages. */
const MAX_PAGES = 20

async function fetchAll(
  fetchGoogle: FetchGoogle,
  url: string,
  kind: string,
  query: Query,
): Promise<unknown[]> {
  const all: unknown[] = []
  let pageToken: string | undefined

  for (let page = 0; page < MAX_PAGES; page++) {
    const { items, nextPageToken } = readPage(
      await fetchGoogle(url, { query: { ...query, pageToken } }),
      kind,
    )
    all.push(...items)
    if (!nextPageToken) return all
    pageToken = nextPageToken
  }

  throw new Error('Too many pages in a calendar response')
}

function fetchEvents(fetchGoogle: FetchGoogle, calendar: StudentCalendar, range: DateRange) {
  return fetchAll(
    fetchGoogle,
    `${CALENDAR_API}/calendars/${encodeURIComponent(calendar.id)}/events`,
    'calendar#events',
    {
      timeMin: `${range.from}T00:00:00+09:00`,
      timeMax: `${addDays(range.to, 1)}T00:00:00+09:00`,
      timeZone: 'Asia/Tokyo',
      singleEvents: true,
      orderBy: 'startTime',
      maxResults: 250,
      // Only what the mapper reads: no attendees, organisers or other personal data.
      fields:
        'kind,nextPageToken,items(status,eventType,summary,description,location,start,end,htmlLink,hangoutLink,conferenceData/entryPoints(entryPointType,uri))',
    },
  )
}

/** A lost Google session has already ended the student's session, so the others cannot help. */
function isSessionLost(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'statusCode' in error && error.statusCode === 401
  )
}

async function readCalendar(fetchGoogle: FetchGoogle, calendar: StudentCalendar, range: DateRange) {
  return mapEvents(await fetchEvents(fetchGoogle, calendar, range), calendar, range)
}

async function readOwnCalendars(
  fetchGoogle: FetchGoogle,
  range: DateRange,
  sharedCalendarId: string,
) {
  const list = await fetchAll(
    fetchGoogle,
    `${CALENDAR_API}/users/me/calendarList`,
    'calendar#calendarList',
    {
      maxResults: 250,
      fields: 'kind,nextPageToken,items(id,accessRole,primary)',
    },
  )

  return Promise.allSettled(
    toStudentCalendars(list, sharedCalendarId).map((calendar) =>
      readCalendar(fetchGoogle, calendar, range),
    ),
  )
}

/**
 * Classes from the student's calendars, and those of the selected courses from the shared KIC
 * one, which is not read without a selection. A calendar that fails is reported as `incomplete`;
 * the call fails only when no calendar could be read.
 */
export async function readStudentSchedule(
  fetchGoogle: FetchGoogle,
  range: DateRange,
  sharedCalendarId: string,
  selected: readonly SelectedCourse[] = [],
): Promise<ScheduleResponse> {
  // Not the student's: no links to edit its events, and only its classes are taken.
  const sharedCalendar = { id: sharedCalendarId, isPrimary: false, isEditable: false }
  const [own, sharedResults] = await Promise.all([
    readOwnCalendars(fetchGoogle, range, sharedCalendarId),
    Promise.allSettled(
      (selected.length > 0 ? [sharedCalendar] : []).map((calendar) =>
        readCalendar(fetchGoogle, calendar, range),
      ),
    ),
  ])

  const results = [...own, ...sharedResults]
  const failures = results.filter((result) => result.status === 'rejected')
  const lost = failures.find((failure) => isSessionLost(failure.reason))

  if (lost) throw lost.reason
  if (failures[0] && failures.length === results.length) throw failures[0].reason

  const loaded = own.filter((result) => result.status === 'fulfilled')
  const ownClasses = loaded.flatMap((result) => result.value.classes)
  const [shared] = sharedResults.filter((result) => result.status === 'fulfilled')

  return {
    classes: mergeClasses(
      shared ? applySelection(ownClasses, shared.value.classes, selected) : ownClasses,
    ),
    dayEvents: loaded.flatMap((result) => result.value.dayEvents),
    incomplete: failures.length > 0,
  }
}
