import type { H3Event } from 'h3'

/**
 * The signed-in student's ID, if the page was opened for them. A tab that one student left open
 * sends the cookies of the next one: it must neither load their courses nor store its own for them.
 */
export async function requireSelectionOwner(event: H3Event): Promise<string> {
  const { user } = await requireUserSession(event)

  if (getHeader(event, SELECTION_OWNER_HEADER) !== user.id) {
    throw createError({
      statusCode: 409,
      statusMessage: 'Another account is signed in',
      data: { code: ACCOUNT_CHANGED_CODE },
    })
  }

  return user.id
}
