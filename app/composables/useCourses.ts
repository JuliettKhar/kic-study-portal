import type { Course } from '#shared/utils/courses'

/** Courses a student can take, from `GET /api/courses`. */
export function useCourses() {
  const { $api } = useNuxtApp()

  const { data, status, refresh } = useAsyncData(
    'courses',
    () => $api<Course[]>('/api/courses'),
    // Loaded in the browser like the schedule, so the page shows its skeleton and its own error.
    { server: false, lazy: true },
  )

  return {
    courses: computed(() => listCourses(data.value ?? [])),
    status: computed((): 'loading' | 'error' | 'ready' => {
      if (status.value === 'error') return 'error'
      return status.value === 'success' ? 'ready' : 'loading'
    }),
    refresh,
  }
}
