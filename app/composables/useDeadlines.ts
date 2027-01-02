import type { DeadlinesResponse } from '#shared/utils/deadlines'

/** Shortest time between two automatic refreshes. */
const REFRESH_MS = 60_000
/** How often the page compares the deadlines with the clock. */
const CLOCK_MS = 10_000

/**
 * The student's deadlines from `/api/deadlines`, kept up to date while the page is open: a passed
 * deadline is marked by the clock, and work submitted in another tab goes when the student is back.
 */
export function useDeadlines() {
  const { $api } = useNuxtApp()
  const getOwnerHeader = useOwnerHeader()

  const response = shallowRef<DeadlinesResponse>()
  const errorCode = ref<string>()
  const isLoading = ref(true)
  const now = ref(Date.now())
  let startedAt = 0
  let isRunning = false
  let refreshTimer: ReturnType<typeof setTimeout> | undefined

  async function load() {
    if (isRunning) return
    isRunning = true
    isLoading.value = true
    startedAt = Date.now()
    try {
      response.value = await $api<DeadlinesResponse>('/api/deadlines', {
        headers: getOwnerHeader(),
      })
    } catch (error) {
      errorCode.value = readErrorCode(error)
      // The page starts again for the student who is signed in now.
      if (errorCode.value === ACCOUNT_CHANGED_CODE) reloadNuxtApp({ force: true })
    } finally {
      now.value = Date.now()
      isLoading.value = false
      isRunning = false
    }
  }

  function onVisibilityChange() {
    clearTimeout(refreshTimer)
    if (document.visibilityState !== 'visible') return

    now.value = Date.now()
    // Back within a minute: the refresh waits for the rest of it, so a submission is not missed.
    refreshTimer = setTimeout(load, Math.max(0, startedAt + REFRESH_MS - Date.now()))
  }

  // Google data loads in the browser, so a slow call does not hold the page (ADR-0003).
  onMounted(() => {
    load()
    const clock = setInterval(() => (now.value = Date.now()), CLOCK_MS)
    document.addEventListener('visibilitychange', onVisibilityChange)
    onBeforeUnmount(() => {
      clearInterval(clock)
      clearTimeout(refreshTimer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    })
  })

  return {
    deadlines: computed(() => updateDeadlines(response.value?.deadlines ?? [], now.value)),
    /** Current JST day, by the same clock as the overdue marks. */
    today: computed(() => toJst(new Date(now.value)).date),
    incomplete: computed(() => response.value?.incomplete ?? false),
    status: computed((): ScheduleStatus => {
      // A failed refresh keeps the deadlines that are already on the page.
      if (response.value) return 'ready'
      return isLoading.value ? 'loading' : 'error'
    }),
    errorCode: computed(() => (response.value ? undefined : errorCode.value)),
    retry: load,
  }
}
