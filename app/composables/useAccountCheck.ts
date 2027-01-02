/**
 * Another student can sign in, or this one sign out, from a second tab. When somebody comes back to
 * this tab, the page starts again for the student who is signed in now, or goes to the login page,
 * so it does not go on showing the data of the first one. To be called in the setup of a page with
 * a student's data.
 *
 * `onAccountGone` runs before that, to give up what can no longer be saved. Otherwise the browser
 * would ask about unsaved changes, and "Cancel" would keep the data on the screen.
 */
export function useAccountCheck(onAccountGone?: () => void) {
  const { user } = useUserSession()
  let isRunning = false

  async function check() {
    if (isRunning || document.visibilityState !== 'visible') return

    isRunning = true
    try {
      const session = await $fetch<{ user?: { id: string } }>('/api/_auth/session', { retry: 0 })
      if (session.user?.id === user.value?.id) return

      onAccountGone?.()
      await nextTick()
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
