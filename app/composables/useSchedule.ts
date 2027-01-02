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

/** Months already loaded, `YYYY-MM` → answer. Owned by the page, so it is gone when the page is left. */
export type ScheduleCache = Map<string, ScheduleResponse>

/**
 * Schedule of one `YYYY-MM` month from `/api/schedule`. Each month has its own key, so changing
 * the month never shows the previous one's data, and equal months share one request.
 * A month in `cache` is shown at once and refreshed in the background; `cache` must be reactive.
 */
export function useSchedule(month: MaybeRefOrGetter<string>, cache: ScheduleCache) {
  const { $api } = useNuxtApp()
  // A computed string changes only with the month: choosing another day must not reload it.
  const current = computed(() => toValue(month))

  const { status, error } = useAsyncData(
    () => `schedule-${current.value}`,
    async () => {
      // Read before waiting: the visible month can change while the answer is on its way.
      const requested = current.value
      const from = `${requested}-01`
      const response = await $api<ScheduleResponse>('/api/schedule', {
        query: { from, to: addDays(addMonths(from, 1), -1) },
      })

      cache.set(requested, response)
      return response
    },
    // Google data loads in the browser, so a slow call does not hold the page (ADR-0003).
    { server: false, lazy: true, dedupe: 'defer' },
  )

  const response = computed(() => cache.get(current.value))

  return {
    classes: computed(() => response.value?.classes ?? []),
    dayEvents: computed(() => response.value?.dayEvents ?? []),
    incomplete: computed(() => response.value?.incomplete ?? false),
    status: computed((): ScheduleStatus => {
      // A failed refresh keeps the classes that are already on the page.
      if (response.value) return 'ready'
      return status.value === 'error' ? 'error' : 'loading'
    }),
    errorCode: computed(() => (response.value ? undefined : readErrorCode(error.value))),
  }
}
