/**
 * The downloadable schedule (#76, ADR-0005): which days it covers and what an event says.
 * Free of Nuxt imports for the unit tests (`npm test`).
 */
import { getAcademicYear } from '../../shared/utils/schedule.ts'
import type { ScheduleDelivery } from '../../shared/utils/schedule.ts'
import { writeIcs } from './ics.ts'
import type { IcsEvent } from './ics.ts'
import { CalendarPayloadError, EXPORT_MARK } from './schedule-mapper.ts'
import type { ClassCandidate, DateRange } from './schedule-mapper.ts'

/** Both languages: the file stays in a calendar after the language of the portal was changed. */
const DELIVERY_LABELS: Record<ScheduleDelivery, string> = {
  online: 'オンライン / Online',
  classroom: '対面 / Classroom',
  hybrid: '対面・オンライン / Classroom and online',
}

/** From today to the end of the academic year, March 31. */
export function getExportRange(today: string): DateRange {
  return { from: today, to: `${getAcademicYear(today) + 1}-03-31` }
}

/** Follows the Google event when it is moved, without giving its ID away. */
async function getUid({ eventId }: ClassCandidate): Promise<string> {
  if (!eventId) throw new CalendarPayloadError('Expected an event with an ID')

  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(eventId))
  const hex = Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0'))
  return `${hex.join('')}@kic-study-portal`
}

async function toIcsEvent(candidate: ClassCandidate): Promise<IcsEvent> {
  const { courseCode, syllabusNumber, item } = candidate
  const course = [syllabusNumber, courseCode].filter(Boolean).join(' ')

  return {
    uid: await getUid(candidate),
    start: new Date(`${item.date}T${item.startTime}:00+09:00`),
    end: new Date(`${item.date}T${item.endTime}:00+09:00`),
    // The title format of the KIC calendar: the schedule recognises the imported event by it and
    // does not show the class twice.
    summary: `${course}: ${item.title}${item.teacher ? ` / ${item.teacher}` : ''}`,
    location: item.room,
    description: [
      `形式 / Format: ${DELIVERY_LABELS[item.delivery]}`,
      ...(item.meetingUrl ? [`会議リンク / Meeting link: ${item.meetingUrl}`] : []),
      EXPORT_MARK,
    ].join('\n'),
  }
}

export async function writeScheduleFile(
  classes: readonly ClassCandidate[],
  createdAt: Date,
): Promise<string> {
  return writeIcs(await Promise.all(classes.map(toIcsEvent)), createdAt)
}
