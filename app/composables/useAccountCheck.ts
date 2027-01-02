/**
 * Another student can sign in, or this one sign out, from a second tab. When somebody comes back to
 * this tab, the page starts again if it was opened for someone else, so it does not go on showing
 * the data of the first student. To be called in the setup of a page with a student's data.
 */
export function useAccountCheck() {
  const { user } = useUserSession()
  let isRunning = false

  async function check() {
    if (isRunning || document.visibilityState !== 'visible') return

    isRunning = true
    try {
      const session = await $fetch<{ user?: { id: string } }>('/api/_auth/session', { retry: 0 })
      if (session.user?.id !== user.value?.id) {
        // Once: with unsaved changes the browser asks first, and the answer can be to stay.
        stop()
        reloadNuxtApp({ force: true })
      }
    } catch {
      // Offline, for example. The server still refuses this page's requests for another student.
    } finally {
      isRunning = false
    }
  }

  function stop() {
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('focus', check)
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', check)
    // Two windows side by side are both visible all the time.
    window.addEventListener('focus', check)
  })
  onBeforeUnmount(stop)
}
