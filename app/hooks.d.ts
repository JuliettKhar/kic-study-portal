declare module '#app' {
  interface RuntimeNuxtHooks {
    /** Before the student signs out; a page with unsaved changes can refuse it. */
    'portal:sign-out': (attempt: { isRefused: boolean }) => void | Promise<void>
  }
}

export {}
