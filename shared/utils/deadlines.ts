/** One assignment the student has not submitted yet (#18). */
export interface Deadline {
  id: string
  title: string
  course: string
  /** JST day, `YYYY-MM-DD`. For a deadline at 0:00 it is the day that ends then. */
  date: string
  /** JST time, `HH:mm`; `24:00` for a deadline at 0:00. */
  time: string
  /** The same moment as an ISO instant, to compare with the current time. */
  dueAt: string
  /** At the time of the answer; `updateDeadlines` brings it up to date. */
  isOverdue: boolean
  /** The assignment in Google Classroom. */
  url?: string
}

/** Answer of `GET /api/deadlines`. */
export interface DeadlinesResponse {
  /** Ordered by the moment they are due, so overdue ones come first. */
  deadlines: Deadline[]
  /** Something could not be read from Classroom, so deadlines may be missing. */
  incomplete: boolean
}

/** How long an overdue assignment stays in the list. */
const OVERDUE_MS = 7 * 24 * 60 * 60 * 1000

/** Whether a deadline belongs in the list: ahead, or overdue for no more than 7 days. */
export function isDeadlineCurrent(dueAt: string, now: number): boolean {
  return now - Date.parse(dueAt) <= OVERDUE_MS
}

/** The list as of `now`, for a page that stays open after it was loaded. */
export function updateDeadlines(deadlines: readonly Deadline[], now: number): Deadline[] {
  return deadlines
    .filter(({ dueAt }) => isDeadlineCurrent(dueAt, now))
    .map((item) => ({ ...item, isOverdue: Date.parse(item.dueAt) <= now }))
}

/** The next one to submit, from an ordered list; only when all are overdue, the first of them. */
export function findNextDeadline(deadlines: readonly Deadline[]): Deadline | undefined {
  return deadlines.find(({ isOverdue }) => !isOverdue) ?? deadlines[0]
}
