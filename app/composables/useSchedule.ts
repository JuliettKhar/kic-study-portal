import type { ScheduleResponse } from '#shared/utils/schedule'

/** Owned by the page, so it is gone when the page is left. */
export interface ScheduleCache {
  /** Months already loaded, `YYYY-MM` → answer. */
  months: Map<string, ScheduleResponse>
  /** Months on their way, so that several readers of one month share its request. */
  requests: Map<string, Promise<ScheduleResponse>>
}

export function createScheduleCache(): ScheduleCache {
  return { months: shallowReactive(new Map()), requests: new Map() }
}

/**
 * Schedule of one `YYYY-MM` month from `/api/schedule`. Each month has its own key, so changing
 * the month never shows the previous one's data. A month in `cache` is shown at once and refreshed
 * in the background; calls with the same `cache` share requests.
 */
export function useSchedule(month: MaybeRefOrGetter<string>, cache: ScheduleCache) {
  const { $api } = useNuxtApp()
  const getOwnerHeader = useOwnerHeader()
  // A computed string changes only with the month: choosing another day must not reload it.
  const current = computed(() => toValue(month))

  function load(requested: string): Promise<ScheduleResponse> {
    const running = cache.requests.get(requested)
    if (running) return running

    const from = `${requested}-01`
    const request = $api<ScheduleResponse>('/api/schedule', {
      query: { from, to: addDays(addMonths(from, 1), -1) },
      headers: getOwnerHeader(),
    })
      .then((response) => {
        cache.months.set(requested, response)
        return response
      })
      .catch((error) => {
        // The page starts again for the student who is signed in now.
        if (readErrorCode(error) === ACCOUNT_CHANGED_CODE) reloadNuxtApp({ force: true })
        throw error
      })
      .finally(() => cache.requests.delete(requested))
    cache.requests.set(requested, request)
    return request
  }

  // Nuxt keeps the handler of the call that created a key, and this one reads its own `current`.
  // With a key shared between calls, a retry would load the month of another call.
  const id = useId()
  const { status, error } = useAsyncData(
    () => `schedule-${id}-${current.value}`,
    () => load(current.value),
    // Google data loads in the browser, so a slow call does not hold the page (ADR-0003).
    { server: false, lazy: true, dedupe: 'defer' },
  )

  const response = computed(() => cache.months.get(current.value))

  return {
    classes: computed(() => response.value?.classes ?? []),
    dayEvents: computed(() => response.value?.dayEvents ?? []),
    terms: computed(() => response.value?.terms ?? []),
    incomplete: computed(() => response.value?.incomplete ?? false),
    /** `undefined` until the month is loaded. */
    hasSelectedCourses: computed(() => response.value?.hasSelectedCourses),
    status: computed((): ScheduleStatus => {
      // A failed refresh keeps the classes that are already on the page.
      if (response.value) return 'ready'
      return status.value === 'error' ? 'error' : 'loading'
    }),
    errorCode: computed(() => (response.value ? undefined : readErrorCode(error.value))),
  }
}
