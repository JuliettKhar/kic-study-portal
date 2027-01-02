import type { Course } from '#shared/utils/courses'

/** `GET /api/courses`: every course of the catalog (#58). */
export default defineEventHandler(async (event): Promise<readonly Course[]> => {
  await requireUserSession(event)

  return getCourseCatalog()
})
