/**
 * The only place that reads and writes a student's course selection (ADR-0007). It is an
 * encrypted cookie now; moving it to PostgreSQL must not touch the callers.
 */
import type { H3Event, SessionConfig } from 'h3'
import type { StoredSelection } from './course-selection'

const COOKIE_NAME = 'kic-courses'

function getCookieConfig(event: H3Event): SessionConfig {
  const { password } = useRuntimeConfig(event).session
  // The selection comes from the cookie only, never from a request header.
  return { name: COOKIE_NAME, password, sessionHeader: false }
}

/**
 * The student's selection; empty when there is none, or it is another student's or last year's.
 * Never writes the cookie: a parallel request could then overwrite a selection just saved.
 */
export async function readCourseSelection(
  event: H3Event,
  ownerId: string,
): Promise<CourseSelection[]> {
  const sealed = getCookie(event, COOKIE_NAME)
  if (!sealed) return []

  try {
    const { data } = await unsealSession(event, getCookieConfig(event), sealed)
    return readStoredSelection(data, ownerId, getAcademicYear(getJstToday()))
  } catch {
    // Damaged, or sealed with an earlier password: it cannot be read again, so start anew.
    console.warn('[courses] The stored selection could not be decrypted')
    return []
  }
}

/** Replaces the selection. It outlives the sign-in session and ends with the academic year. */
export async function writeCourseSelection(
  event: H3Event,
  ownerId: string,
  courses: CourseSelection[],
): Promise<void> {
  const academicYear = getAcademicYear(getJstToday())
  const expires = new Date(`${academicYear + 1}-04-01T00:00:00+09:00`)

  // `httpOnly`, `secure` and `path: /` are the defaults of `useSession`.
  const session = await useSession<StoredSelection>(event, {
    ...getCookieConfig(event),
    cookie: { sameSite: 'lax', expires },
  })
  await session.update({ ownerId, academicYear, courses })
}
