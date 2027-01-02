/** Writes an iCalendar file (RFC 5545). Knows nothing about classes, Google or Nuxt. */

export interface IcsEvent {
  /** Stays the same for the same event, so that a later import can update it. */
  uid: string
  start: Date
  end: Date
  summary: string
  location?: string
  description?: string
}

const MAX_LINE_BYTES = 75
const encoder = new TextEncoder()

/** UTC with `Z`: the same moment for every server and every calendar app, without a VTIMEZONE. */
function formatInstant(instant: Date): string {
  return instant.toISOString().replace(/[-:]|\.\d{3}/g, '')
}

function escapeText(text: string): string {
  return (
    text
      .replace(/\r\n?/g, '\n')
      // Control characters are not allowed in a text value.
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, '')
      .replace(/[\\;,]/g, '\\$&')
      .replace(/\n/g, '\\n')
  )
}

/** Lines are limited in bytes, and a Japanese character has three: it must not be cut in two. */
function foldLine(line: string): string {
  const lines: string[] = []
  let current = ''
  let bytes = 0

  for (const character of line) {
    const size = encoder.encode(character).length
    if (bytes + size > MAX_LINE_BYTES) {
      lines.push(current)
      // The leading space marks a continuation and counts as well.
      current = ' '
      bytes = 1
    }
    current += character
    bytes += size
  }

  return [...lines, current].join('\r\n')
}

function toLines(event: IcsEvent, createdAt: Date): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:${event.uid}`,
    `DTSTAMP:${formatInstant(createdAt)}`,
    `DTSTART:${formatInstant(event.start)}`,
    `DTEND:${formatInstant(event.end)}`,
    `SUMMARY:${escapeText(event.summary)}`,
    ...(event.location ? [`LOCATION:${escapeText(event.location)}`] : []),
    ...(event.description ? [`DESCRIPTION:${escapeText(event.description)}`] : []),
    'END:VEVENT',
  ]
}

export function writeIcs(events: readonly IcsEvent[], createdAt: Date): string {
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KIC Study Portal//Class Schedule//EN',
    ...events.flatMap((event) => toLines(event, createdAt)),
    'END:VCALENDAR',
  ]
    .map((line) => `${foldLine(line)}\r\n`)
    .join('')
}
