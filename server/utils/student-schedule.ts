/**
 * Reads the student's schedule from their own Google calendars and, for the terms, the
 * presentations and the courses they selected, from the shared KIC calendar (ADR-0005).
 * The Google call is a parameter, so the unit tests run this file without Nitro or a network.
 */
import type { ScheduleResponse } from '../../shared/utils/schedule.ts'
import { addDays } from '../../shared/utils/schedule.ts'
import { fetchAllPages, isSessionLost } from './google-pages.ts'
import type { FetchGoogle } from './google-pages.ts'
import {
  mapEvents,
  mergeCandidates,
  mergeClasses,
  mergeDayEvents,
  readPage,
  readPresentations,
  readTerms,
  toStudentCalendars,
} from './schedule-mapper.ts'
import type { ClassCandidate, DateRange, StudentCalendar } from './schedule-mapper.ts'
import { selectClasses } from './selected-classes.ts'
import type { SelectedCourse } from './selected-classes.ts'

const CALENDAR_API = 'https://www.googleapis.com/calendar/v3'
function fetchAll(
  fetchGoogle: FetchGoogle,
  url: string,
  kind: string,
  query: Record<string, string | number | boolean>,
): Promise<unknown[]> {
  return fetchAllPages(fetchGoogle, url, query, (payload) => readPage(payload, kind))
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
        'kind,nextPageToken,items(id,status,eventType,summary,description,location,start,end,htmlLink,hangoutLink,conferenceData/entryPoints(entryPointType,uri))',
    },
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

function throwIfSessionLost(results: PromiseSettledResult<unknown>[]): void {
  const lost = results.find(
    (result) => result.status === 'rejected' && isSessionLost(result.reason),
  )
  if (lost?.status === 'rejected') throw lost.reason
}

/** Both sources, each with its own failures: a refused calendar list does not hide the shared one. */
async function readCalendars(fetchGoogle: FetchGoogle, range: DateRange, sharedCalendarId: string) {
  const [ownList, shared] = await Promise.allSettled([
    readOwnCalendars(fetchGoogle, range, sharedCalendarId),
    readSharedCalendar(fetchGoogle, sharedCalendarId, range),
  ])
  const own = ownList.status === 'fulfilled' ? ownList.value : [ownList]

  throwIfSessionLost([...own, shared])
  return { own, shared }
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
  const { own, shared: sharedResult } = await readCalendars(fetchGoogle, range, sharedCalendarId)

  const results = selected.length > 0 ? [...own, sharedResult] : own
  const failures = results.filter((result) => result.status === 'rejected')
  if (failures[0] && failures.length === results.length) throw failures[0].reason

  const loaded = own.filter((result) => result.status === 'fulfilled')
  const ownClasses = loaded.flatMap((result) => result.value.classes)
  const shared = sharedResult.status === 'fulfilled' ? sharedResult.value : undefined

  const split = shared && selectClasses(ownClasses, shared.classes, selected)

  return {
    classes: mergeClasses(split ? [...split.others, ...split.selected] : ownClasses),
    dayEvents: mergeDayEvents(
      loaded.flatMap((result) => result.value.dayEvents),
      shared?.dayEvents ?? [],
    ),
    terms: shared?.terms ?? [],
    incomplete: failures.length > 0,
    hasSelectedCourses: selected.length > 0,
  }
}

/**
 * Only the classes of the selected courses from the shared KIC calendar, for the download (#76).
 * Fails when that calendar cannot be read. The student's own calendars add only meeting links, so
 * without them the classes are still complete, and `incomplete` says that links may be missing.
 */
export async function readSelectedClasses(
  fetchGoogle: FetchGoogle,
  range: DateRange,
  sharedCalendarId: string,
  courses: readonly SelectedCourse[],
): Promise<{ classes: ClassCandidate[]; incomplete: boolean }> {
  const { own, shared } = await readCalendars(fetchGoogle, range, sharedCalendarId)
  if (shared.status === 'rejected') throw shared.reason

  const ownClasses = own.flatMap((result) =>
    result.status === 'fulfilled' ? result.value.classes : [],
  )
  return {
    classes: mergeCandidates(selectClasses(ownClasses, shared.value.classes, courses).selected),
    incomplete: own.some((result) => result.status === 'rejected'),
  }
}
