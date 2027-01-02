/**
 * `changed` and `unchanged` compare the draft with the last saved selection. In `loading` and
 * `unavailable` the saved selection is not known, so nothing can be changed or saved.
 */
export type CourseSelectionStatus =
  'loading' | 'unavailable' | 'unchanged' | 'changed' | 'saving' | 'saved' | SaveFailure

/** `rejected`: a course cannot be saved. `otherAccount`: another student has signed in since. */
type SaveFailure = 'error' | 'rejected' | 'otherAccount'

/** A save that hangs must end, because leaving the page waits for it. */
const SAVE_TIMEOUT_MS = 10_000

function toFailure(code: string | undefined): SaveFailure {
  if (code === INVALID_SELECTION_CODE) return 'rejected'
  return code === ACCOUNT_CHANGED_CODE ? 'otherAccount' : 'error'
}

/**
 * The courses the student takes: a draft to edit, and the last saved version of it. The only
 * place that loads and stores the selection; to be called in the setup of a page.
 */
export function useCourseSelection() {
  const nuxtApp = useNuxtApp()
  const { $api } = nuxtApp
  const getOwnerHeader = useOwnerHeader()

  const saved = ref<CourseSelection[]>([])
  const draft = ref<CourseSelection[]>([])
  const loadStatus = ref<'loading' | 'error' | 'ready'>('loading')
  const request = ref<'idle' | 'saving' | 'saved' | SaveFailure>('idle')
  /** The save on its way; whether it succeeded. */
  let running: Promise<boolean> | undefined

  const isChanged = computed(() => !isSameSelection(draft.value, saved.value))

  const status = computed((): CourseSelectionStatus => {
    if (loadStatus.value === 'loading') return 'loading'
    if (loadStatus.value === 'error') return 'unavailable'
    if (request.value === 'saving') return 'saving'
    if (!isChanged.value) return request.value === 'saved' ? 'saved' : 'unchanged'
    return request.value === 'idle' || request.value === 'saved' ? 'changed' : request.value
  })

  // Not `useAsyncData`: its cache could show the selection of an earlier visit as the saved one.
  async function load() {
    loadStatus.value = 'loading'
    try {
      saved.value = await $api<CourseSelection[]>('/api/me/courses', { headers: getOwnerHeader() })
      draft.value = saved.value
      loadStatus.value = 'ready'
    } catch (error) {
      // Shown on the page with a retry button.
      loadStatus.value = 'error'
      // Nothing is lost yet, so the page starts again for the student who is signed in now.
      if (readErrorCode(error) === ACCOUNT_CHANGED_CODE) reloadNuxtApp({ force: true })
    }
  }
  onMounted(load)

  function update(selection: CourseSelection[]) {
    // An edit of an unknown selection could later replace the stored one.
    if (loadStatus.value !== 'ready') return

    draft.value = selection
    // A message about the previous attempt no longer describes the draft.
    if (request.value !== 'saving') request.value = 'idle'
  }

  function add(item: CourseSelection) {
    if (draft.value.some(({ syllabusNumber }) => syllabusNumber === item.syllabusNumber)) return
    update([...draft.value, item])
  }

  function remove(syllabusNumber: string) {
    update(draft.value.filter((item) => item.syllabusNumber !== syllabusNumber))
  }

  function setTrack(syllabusNumber: string, track: CourseTrack) {
    update(
      draft.value.map((item) =>
        item.syllabusNumber === syllabusNumber ? { ...item, track } : item,
      ),
    )
  }

  function reset() {
    update(saved.value)
  }

  async function store(selection: CourseSelection[]): Promise<boolean> {
    request.value = 'saving'
    try {
      await $api('/api/me/courses', {
        method: 'PUT',
        body: selection,
        headers: getOwnerHeader(),
        timeout: SAVE_TIMEOUT_MS,
      })
      // The draft can change while the request is on its way; only what was sent is saved.
      saved.value = selection
      request.value = 'saved'
      return true
    } catch (error) {
      // Shown in the save bar; the draft is kept, so the student can try again.
      request.value = toFailure(readErrorCode(error))
      return false
    }
  }

  async function save() {
    if (loadStatus.value !== 'ready' || request.value === 'saving' || !isChanged.value) return

    running = store(draft.value)
    await running
  }

  /** Another account has signed in, or nobody is: the changes can no longer be saved, so nothing is asked. */
  const hasUnsavedChanges = computed(
    () => request.value === 'saving' || (isChanged.value && request.value !== 'otherAccount'),
  )

  /** The student of this page is no longer signed in, so the draft can no longer be saved. */
  function giveUp() {
    request.value = 'otherAccount'
  }

  const isAskingToLeave = ref(false)
  /** Only between the redirect below and the guard call that it causes. */
  let isRedirected = false
  let resolveLeave: ((leave: boolean) => void) | undefined

  /** Answer to the question whether to leave without saving. */
  function answerLeave(leave: boolean) {
    isAskingToLeave.value = false
    resolveLeave?.(leave)
    resolveLeave = undefined
  }

  function askToLeave(): Promise<boolean> {
    // The browser's Back button still works above the question; only the last attempt counts.
    answerLeave(false)
    isAskingToLeave.value = true
    return new Promise((resolve) => (resolveLeave = resolve))
  }

  // The schedule must not load before the new selection is stored. After a failed save the student
  // stays here, because leaving would lose both the message and the draft. Sign-in is let through: a lost
  // session redirects there from inside the request, which would otherwise wait for itself.
  onBeforeRouteLeave(async (to) => {
    if (to.path === '/login') return answerLeave(false)
    if (isRedirected) {
      isRedirected = false
      return
    }
    if (request.value === 'saving' && !(await running)) return false
    // Also after a save: the draft can have changed while it was on its way.
    if (!hasUnsavedChanges.value) return

    const isRepeated = isAskingToLeave.value
    if (!(await askToLeave())) return false
    // Refusing the earlier Back moved the browser history, so the address would not match the page:
    // open the page as a new entry instead.
    if (isRepeated) {
      isRedirected = true
      return to.fullPath
    }
  })

  // Signing out ends the session before it leaves the page, so the question comes first.
  let removeHook: (() => void) | undefined
  onMounted(() => {
    removeHook = nuxtApp.hook('portal:sign-out', async (attempt) => {
      if (request.value === 'saving') await running
      if (hasUnsavedChanges.value && !(await askToLeave())) attempt.isRefused = true
    })
  })
  onBeforeUnmount(() => removeHook?.())

  // Closing and reloading the tab: the browser asks in its own words.
  function onBeforeUnload(event: BeforeUnloadEvent) {
    event.preventDefault()
  }
  // Only while needed: the listener can keep the browser from restoring the page quickly.
  watch(hasUnsavedChanges, (isUnsaved) => {
    if (isUnsaved) window.addEventListener('beforeunload', onBeforeUnload)
    else window.removeEventListener('beforeunload', onBeforeUnload)
  })
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onBeforeUnload))

  return {
    draft: readonly(draft),
    loadStatus: readonly(loadStatus),
    status,
    isAskingToLeave: readonly(isAskingToLeave),
    answerLeave,
    load,
    add,
    remove,
    setTrack,
    reset,
    save,
    giveUp,
  }
}
