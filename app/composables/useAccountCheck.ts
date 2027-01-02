/**
 * Another student can sign in, or this one sign out, from a second tab. When somebody comes back to
 * this tab, the page starts again if it was opened for someone else, so it does not go on showing
 * the data of the first student. To be called in the setup of a page with a student's data.
 *
 * `onOtherStudent` runs before that, to give up what only the first student could have saved.
 */
export function useAccountCheck(onOtherStudent?: () => void) {
  const { user } = useUserSession()
  /** The account this tab has reacted to, so that a refused reload is not asked for again. */
  let handledId = user.value?.id
  let isRunning = false

  async function check() {
    if (isRunning || document.visibilityState !== 'visible') return

    isRunning = true
    try {
      const session = await $fetch<{ user?: { id: string } }>('/api/_auth/session', { retry: 0 })
      const id = session.user?.id
      const isHandled = id === handledId
      handledId = id
      if (isHandled || id === user.value?.id) return

      // Signed out only: with unsaved changes the browser asks first, as the same student can return.
      if (id) {
        onOtherStudent?.()
        await nextTick()
      }
      reloadNuxtApp({ force: true })
    } catch {
      // Offline, for example. The server still refuses this page's requests for another student.
    } finally {
      isRunning = false
    }
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', check)
    // Two windows side by side are both visible all the time.
    window.addEventListener('focus', check)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('focus', check)
  })
}
