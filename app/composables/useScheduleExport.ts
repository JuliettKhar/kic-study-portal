export type ScheduleExportStatus =
  | 'idle'
  | 'loading'
  | 'done'
  /** Downloaded, but some of the student's calendars failed, so meeting links may be missing. */
  | 'doneIncomplete'
  | 'empty'
  | 'noCourses'
  | 'scopeMissing'
  | 'error'

/** A fast answer can come between the two clicks of a double click. */
const DOUBLE_CLICK_MS = 1000
/** Safari reads the file after the click, so it must not be gone at once. */
const KEEP_FILE_MS = 60_000

function toFailure(code: string | undefined): ScheduleExportStatus {
  switch (code) {
    case ScheduleExportCode.Empty:
      return 'empty'
    case ScheduleExportCode.NoCourses:
      return 'noCourses'
    case GoogleErrorCode.ScopeMissing:
      return 'scopeMissing'
    default:
      return 'error'
  }
}

function saveFile(content: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), KEEP_FILE_MS)
}

/**
 * Downloads the classes as an `.ics` file (#76). Not a plain link: the page has to tell a file
 * with missing links from a complete one, and to show an error instead of opening it.
 */
export function useScheduleExport() {
  const { $api } = useNuxtApp()
  const { user } = useUserSession()
  const status = ref<ScheduleExportStatus>('idle')
  let downloadedAt = 0

  async function download() {
    if (status.value === 'loading' || Date.now() - downloadedAt < DOUBLE_CLICK_MS) return

    status.value = 'loading'
    try {
      // No `responseType`: with one, the JSON of an error is not parsed and its code is lost.
      const { _data: content, headers } = await $api.raw<string>('/api/schedule/export', {
        headers: { [SELECTION_OWNER_HEADER]: user.value?.id ?? '' },
      })
      if (!content) throw new Error('Empty file')

      const name = /filename="([^"]+)"/.exec(headers.get('content-disposition') ?? '')?.[1]
      saveFile(content, name ?? 'kic-schedule.ics')
      downloadedAt = Date.now()
      status.value = headers.has(EXPORT_INCOMPLETE_HEADER) ? 'doneIncomplete' : 'done'
    } catch (error) {
      const code = readErrorCode(error)
      // Shown on the page; only a page of another student has to start again.
      status.value = toFailure(code)
      if (code === ACCOUNT_CHANGED_CODE) reloadNuxtApp()
    }
  }

  return { status: readonly(status), download }
}
