/**
 * Reads the student's schedule from their own Google calendars and, for the terms, the
 * presentations and the courses they selected, from the shared KIC calendar (ADR-0005).
 * The Google call is a parameter, so the unit tests run this file without Nitro or a network.
 */
import type { ScheduleResponse } from '../../shared/utils/schedule.ts'
import { addDays } from '../../shared/utils/schedule.ts'
import {
  mapEvents,
  mergeClasses,
  mergeDayEvents,
  readPage,
  readPresentations,
  readTerms,
  toStudentCalendars,
} from './schedule-mapper.ts'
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

/** Its other events are dropped here: the shared calendar holds every course and school event. */
async function readSharedCalendar(fetchGoogle: FetchGoogle, id: string, range: DateRange) {
  // Not the student's: no links to edit its events.
  const calendar = { id, isPrimary: false, isEditable: false }
  const events = await fetchEvents(fetchGoogle, calendar, range)
  return {
    classes: mapEvents(events, calendar, range).classes,
    dayEvents: readPresentations(events, range),
    terms: readTerms(events),
  }
}

/**
 * Classes from the student's calendars, and those of the selected courses from the shared KIC
 * one. A calendar that fails is reported as `incomplete`; the call fails only when no calendar
 * with classes of the student could be read. Without a selection the shared calendar is not one
 * of them: it gives only terms and presentations, so neither its failure nor its success counts.
 */
export async function readStudentSchedule(
  fetchGoogle: FetchGoogle,
  range: DateRange,
  sharedCalendarId: string,
  selected: readonly SelectedCourse[] = [],
): Promise<ScheduleResponse> {
  const [own, [sharedResult]] = await Promise.all([
    readOwnCalendars(fetchGoogle, range, sharedCalendarId),
    Promise.allSettled([readSharedCalendar(fetchGoogle, sharedCalendarId, range)]),
  ])

  const lost = [...own, sharedResult].find(
    (result) => result.status === 'rejected' && isSessionLost(result.reason),
  )
  if (lost?.status === 'rejected') throw lost.reason

  const results = selected.length > 0 ? [...own, sharedResult] : own
  const failures = results.filter((result) => result.status === 'rejected')
  if (failures[0] && failures.length === results.length) throw failures[0].reason

  const loaded = own.filter((result) => result.status === 'fulfilled')
  const ownClasses = loaded.flatMap((result) => result.value.classes)
  const shared = sharedResult.status === 'fulfilled' ? sharedResult.value : undefined

  return {
    classes: mergeClasses(
      shared ? applySelection(ownClasses, shared.classes, selected) : ownClasses,
    ),
    dayEvents: mergeDayEvents([
      ...loaded.flatMap((result) => result.value.dayEvents),
      ...(shared?.dayEvents ?? []),
    ]),
    terms: shared?.terms ?? [],
    incomplete: failures.length > 0,
  }
}
