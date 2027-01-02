/** `changed` and `unchanged` compare the draft with the last saved selection. */
export type CourseSelectionStatus = 'unchanged' | 'changed' | 'saving' | 'saved' | 'error'

/**
 * The only place that loads and stores the selection. There is no endpoint yet, so the saved
 * selection lives in the page and is gone when the student leaves it. #61 adds the endpoint;
 * #62 loads `saved` from it and sends the selection here.
 */
async function storeSelection(_selection: CourseSelection[]): Promise<void> {}

/** The courses the student takes: a draft to edit, and the last saved version of it. */
export function useCourseSelection() {
  const saved = ref<CourseSelection[]>([])
  const draft = ref<CourseSelection[]>([])
  const request = ref<'idle' | 'saving' | 'saved' | 'error'>('idle')

  const isChanged = computed(() => !isSameSelection(draft.value, saved.value))

  const status = computed((): CourseSelectionStatus => {
    if (request.value === 'saving') return 'saving'
    if (!isChanged.value) return request.value === 'saved' ? 'saved' : 'unchanged'
    return request.value === 'error' ? 'error' : 'changed'
  })

  function update(selection: CourseSelection[]) {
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

  async function save() {
    if (request.value === 'saving' || !isChanged.value) return

    // The draft can change while the request is on its way; only what was sent is saved.
    const sent = draft.value
    request.value = 'saving'
    try {
      await storeSelection(sent)
      saved.value = sent
      request.value = 'saved'
    } catch {
      // Shown in the save bar; the draft is kept, so the student can try again.
      request.value = 'error'
    }
  }

  return { draft: readonly(draft), status, add, remove, setTrack, reset, save }
}
