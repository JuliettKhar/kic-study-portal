/**
 * Names the student this page was opened for. Another one can sign in from a second tab; the server
 * then refuses this page's requests with `ACCOUNT_CHANGED_CODE`.
 */
export function useOwnerHeader() {
  const { user } = useUserSession()
  return () => ({ [SELECTION_OWNER_HEADER]: user.value?.id ?? '' })
}
