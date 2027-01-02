// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: [
    '@nuxt/eslint',
    '@nuxt/fonts',
    'nuxt-auth-utils',
    '@nuxtjs/i18n',
    [
      '@nuxt/icon',
      {
        mode: 'svg',
        serverBundle: 'local',
        // Ship used icons with the client and never call the public Iconify API (see ADR-0002).
        // Scanning .ts too: nav icon names live in `app/utils`.
        clientBundle: { scan: { globInclude: ['**/*.{vue,ts}'] } },
        fallbackToApi: false,
      },
    ],
  ],
  css: ['~/assets/styles/main.scss'],
  i18n: {
    // See ADR-0004. Message files live in `i18n/locales/<code>/`, one per feature area.
    defaultLocale: 'ja',
    strategy: 'no_prefix',
    locales: [
      {
        code: 'ja',
        language: 'ja-JP',
        files: [
          'ja/common.json',
          'ja/nav.json',
          'ja/auth.json',
          'ja/dashboard.json',
          'ja/schedule.json',
          'ja/courses.json',
        ],
      },
      {
        code: 'en',
        language: 'en-US',
        files: [
          'en/common.json',
          'en/nav.json',
          'en/auth.json',
          'en/dashboard.json',
          'en/schedule.json',
          'en/courses.json',
        ],
      },
    ],
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'i18n_locale',
    },
  },
  runtimeConfig: {
    auth: {
      // Google Workspace domain allowed to sign in, override with NUXT_AUTH_ALLOWED_DOMAIN.
      allowedDomain: 'st.kic.ac.jp',
    },
    public: {
      // Linked where the portal shows only Google Classroom. Override with NUXT_PUBLIC_MOODLE_URL.
      moodleUrl: 'https://moodle.kic.ac.jp',
      // Shared KIC class calendar: linked from the schedule page and never read as the student's own.
      // Override with NUXT_PUBLIC_CLASS_CALENDAR_ID.
      classCalendarId: 'kic.ac.jp_7ua3vkq97tjm0s5i37cr46bhv0@group.calendar.google.com',
    },
  },
  $production: {
    hooks: {
      // Development-only tools under app/pages/debug/ (their APIs answer 404 outside development).
      'pages:extend'(pages) {
        for (let i = pages.length - 1; i >= 0; i--) {
          if (pages[i]?.path.startsWith('/debug/')) {
            pages.splice(i, 1)
          }
        }
      },
    },
  },
  fonts: {
    // Weights used by the typography scale in docs/design/design.md; the module loads only 400 by default.
    defaults: {
      weights: [400, 500, 600, 700],
    },
  },
})
