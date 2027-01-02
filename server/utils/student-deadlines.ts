/** Reads the student's unsubmitted assignments from Google Classroom (#18). */
import type { DeadlinesResponse } from '../../shared/utils/deadlines.ts'
import { mapDeadlines, readClassroomPage, toClassroomCourse } from './deadline-mapper.ts'
import type { ClassroomCourse } from './deadline-mapper.ts'
import { fetchAllPages, isSessionLost } from './google-pages.ts'
import type { FetchGoogle } from './google-pages.ts'

const COURSES_API = 'https://classroom.googleapis.com/v1/courses'

function fetchList(
  fetchGoogle: FetchGoogle,
  url: string,
  key: string,
  /** Only what the mapper reads: no descriptions, grades, attachments or people. */
  itemFields: string,
  query: Record<string, string> = {},
) {
  return fetchAllPages(
    fetchGoogle,
    url,
    { ...query, pageSize: 100, fields: `nextPageToken,${key}(${itemFields})` },
    (payload) => readClassroomPage(payload, key),
  )
}

async function readCourse(fetchGoogle: FetchGoogle, course: ClassroomCourse, now: number) {
  const url = `${COURSES_API}/${encodeURIComponent(course.id)}/courseWork`
  const [courseWork, submissions] = await Promise.all([
    fetchList(fetchGoogle, url, 'courseWork', 'id,title,alternateLink,dueDate,dueTime'),
    // `-` stands for every assignment of the course.
    fetchList(
      fetchGoogle,
      `${url}/-/studentSubmissions`,
      'studentSubmissions',
      'courseWorkId,state',
      { userId: 'me' },
    ),
  ])
  return mapDeadlines(course, courseWork, submissions, now)
}

/**
 * Deadlines of all active courses. A course that fails is reported as `incomplete`; the call
 * fails only when no course could be read. Without courses the list is empty.
 */
export async function readStudentDeadlines(
  fetchGoogle: FetchGoogle,
  now: number,
): Promise<DeadlinesResponse> {
  const list = await fetchList(fetchGoogle, COURSES_API, 'courses', 'id,name', {
    studentId: 'me',
    courseStates: 'ACTIVE',
  })

  const results = await Promise.allSettled(
    list.map(async (item) => {
      const course = toClassroomCourse(item)
      if (!course) throw new Error('Unreadable Classroom course')
      return readCourse(fetchGoogle, course, now)
    }),
  )

  const failures = results.filter((result) => result.status === 'rejected')
  const lost = failures.find(({ reason }) => isSessionLost(reason))
  if (lost) throw lost.reason
  if (failures[0] && failures.length === results.length) throw failures[0].reason

  const loaded = results.filter((result) => result.status === 'fulfilled')
  return {
    deadlines: loaded
      .flatMap(({ value }) => value.deadlines)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt)),
    incomplete: failures.length > 0 || loaded.some(({ value }) => value.incomplete),
  }
}
