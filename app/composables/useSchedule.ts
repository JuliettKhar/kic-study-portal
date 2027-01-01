import type { ScheduleResponse } from '#shared/utils/schedule'

/** Reads `data.code` from the app's own API error; see `GoogleErrorCode`. */
function readErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('data' in error)) return undefined

  // The response body is `{ statusCode, data: { code } }`, and the error keeps it in `data`.
  const body = error.data
  if (typeof body !== 'object' || body === null || !('data' in body)) return undefined

  const details = body.data
  if (typeof details !== 'object' || details === null || !('code' in details)) return undefined

  return typeof details.code === 'string' ? details.code : undefined
}

/**
 * Schedule of one `YYYY-MM` month from `/api/schedule`. Each month has its own key, so changing
 * the month never shows the previous one's data, and equal months share one request.
 */
export function useSchedule(month: MaybeRefOrGetter<string>) {
  // A computed string changes only with the month: choosing another day must not reload it.
  const current = computed(() => toValue(month))
  const query = computed(() => {
    const from = `${current.value}-01`
    return { from, to: addDays(addMonths(from, 1), -1) }
  })

  const { data, status, error } = useFetch<ScheduleResponse>('/api/schedule', {
    key: () => `schedule-${current.value}`,
    $fetch: useNuxtApp().$api,
    query,
    // Google data loads in the browser, so a slow call does not hold the page (ADR-0003).
    server: false,
    lazy: true,
    dedupe: 'defer',
  })

  return {
    classes: computed(() => data.value?.classes ?? []),
    dayEvents: computed(() => data.value?.dayEvents ?? []),
    incomplete: computed(() => data.value?.incomplete ?? false),
    status: computed((): ScheduleStatus => {
      if (status.value === 'error') return 'error'
      return status.value === 'success' ? 'ready' : 'loading'
    }),
    errorCode: computed(() => readErrorCode(error.value)),
  }
}
