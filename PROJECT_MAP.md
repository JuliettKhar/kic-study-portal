# Project Map

See [Project Memory](MEMORY.md) for integration status and open questions, and [README](README.md) for local setup.

## Modules and External Systems

```mermaid
flowchart LR
  Login["Sign-in UI"] --> OAuth["OAuth handler"]
  OAuth <-->|"OAuth sign-in"| Workspace["Google Workspace / Google OAuth"]
  OAuth -->|"creates"| Session["Nuxt Auth Utils session"]
  Portal["Protected pages (dashboard, schedule, my courses) and portal shell"] -->|"reads"| Session
  Debug["Google debug page"] -->|"via $api"| Handler["Development API handler"]
  Handler --> GoogleClient["Server Google client"]
  GoogleClient -->|"reads and refreshes credentials"| Session
  GoogleClient -->|"refreshes access token"| Workspace
  GoogleClient -->|"reads user info"| UserInfo["Google OpenID UserInfo"]
  Portal -->|"via $api"| ScheduleApi["Schedule API handler"]
  ScheduleApi --> GoogleClient
  Portal -->|"via $api, .ics file"| ExportApi["Schedule export handler"]
  ExportApi --> GoogleClient
  ExportApi -->|"reads selected courses"| SelectionStore
  ExportApi -->|"reads tracks"| Catalog
  GoogleClient -->|"reads the student's calendars and the shared KIC one"| Calendar["Google Calendar"]
  Portal -->|"via $api"| SelectionApi["My courses API handlers"]
  SelectionApi --> SelectionStore["Course selection store"]
  ScheduleApi -->|"reads selected courses"| SelectionStore
  SelectionStore -->|"encrypted cookie"| SelectionCookie["kic-courses cookie"]
  SelectionApi -->|"validates against"| Catalog
  ScheduleApi -->|"reads tracks"| Catalog
  CoursesApi["Course catalog API handlers"] -->|"reads"| Catalog["Course catalog JSON in the repository"]
  Portal -->|"via $api"| CoursesApi
  Portal -->|"via $api"| DeadlinesApi["Deadlines API handler"]
  DeadlinesApi --> GoogleClient
  GoogleClient -->|"reads courses, assignments and own submissions"| Classroom["Google Classroom"]
  Portal -.->|"planned integration"| Moodle["Moodle"]
  Portal -.->|"planned persistence"| Database["PostgreSQL"]
```

## Google Sign-In

```mermaid
flowchart TD
  Login["GET /login"] -->|"full-page navigation"| OAuth["GET /auth/google"]
  OAuth -->|"redirect for sign-in and consent"| Google["Google OAuth"]
  Google -->|"redirect with code"| Callback["Callback on the same route"]
  Callback -->|"validate payload and hosted domain"| Domain{"Allowed account?"}
  Callback -->|"OAuth error"| Error["Redirect to /login with error code"]
  Domain -->|"invalid payload"| Error
  Domain -->|"domain mismatch"| Clear["Clear any existing session"]
  Clear --> Error
  Domain -->|"valid payload and matching domain"| Session["Store user and secure grant"]
  Session -->|"redirect to /"| Guard["Auth middleware checks session"]
  Guard -->|"signed in"| Dashboard["Dashboard"]
  Guard -->|"guest"| Login
```

## Google API Request

```mermaid
flowchart TD
  Page["Google debug page"] -->|"$api GET /api/debug/google"| Handler["Development handler requires a session"]
  Handler -->|"if scope check requested"| Scope["requireGoogleScope"]
  Scope -->|"missing scope"| Forbidden["403 google_scope_missing"]
  Scope -->|"scope present"| Fetch["googleFetch validates Google URL"]
  Handler -->|"if scope check omitted"| Fetch
  Fetch --> Token["getGoogleAccessToken reads secure session"]
  Token -->|"expiring token"| Refresh["Google OAuth token refresh"]
  Refresh -->|"store refreshed grant"| Fetch
  Token -->|"valid token"| Fetch
  Fetch -->|"GET with bearer token"| UserInfo["Google OpenID UserInfo"]
  UserInfo -->|"success"| Result["Handler returns debug summary"]
  UserInfo -->|"other failure"| Error["Server maps upstream error"]
  Token -->|"no grant or refresh token"| Reauth["requireReauth clears session, returns 401"]
  Refresh -->|"invalid_grant"| Reauth
  UserInfo -->|"401"| Reauth
  Reauth -->|"$api redirects"| Login["/login?error=session"]
```

## Module Entry Points

| Area | Start here | Dependencies and callers |
| --- | --- | --- |
| Sign-in and session | [Login page](app/pages/login.vue), [Google OAuth handler](server/routes/auth/google.get.ts) | The login page owns the tablet and mobile card layout. The [auth layout](app/layouts/auth.vue) renders the footer and [background](app/components/auth/AuthBackground.vue). The handler validates Google payloads with the [account mapper](server/utils/google-account.ts). [Session types](shared/auth.d.ts) distinguish browser-readable identity from server-only credentials. See [authentication ADR](docs/architecture/adr/ADR-0003-authentication.md). |
| Google API access | [Google client](server/utils/google-client.ts) | The client exports `requireGoogleScope` and `hasGoogleScope` for checking grants. [Scope definitions](server/utils/google-scopes.ts) list the scopes requested at sign-in. The client delegates refresh to [token management](server/utils/google-token.ts) and maps errors to [shared codes](shared/utils/google-errors.ts). Validate the returned payload before using it. |
| Portal shell | [Default layout](app/layouts/default.vue) | The desktop [sidebar](app/components/layout/AppSidebar.vue) and mobile [bottom navigation](app/components/layout/AppBottomNav.vue) share [navigation definitions](app/utils/navigation.ts). The tablet [drawer](app/components/layout/AppNavDrawer.vue) reuses the sidebar. The [top bar](app/components/layout/AppTopBar.vue) hosts the locale switch and [profile menu](app/components/layout/AppProfileMenu.vue), which reads the session and signs out. |
| Dashboard | [Dashboard page](app/pages/index.vue) | Composes [welcome](app/components/dashboard/WelcomeSection.vue), [today's classes](app/components/dashboard/TodayClassesSection.vue), [upcoming deadline](app/components/dashboard/DeadlinesWidget.vue), and [placeholder cards](app/components/ui/UiPlaceholderCard.vue). The classes section renders [class cards](app/components/dashboard/ClassCard.vue). |
| Class schedule | [Schedule page](app/pages/schedule.vue) | Owns the selected day and month, loads months through [useSchedule](app/composables/useSchedule.ts) and composes the [month calendar](app/components/schedule/MonthCalendar.vue), or on mobile the [week strip](app/components/schedule/WeekStrip.vue), with the class, deadline and exam panels, which share [SchedulePanel](app/components/schedule/SchedulePanel.vue) for loading, empty and error states. The [model and JST date helpers](shared/utils/schedule.ts) and [link checks](shared/utils/links.ts) are shared with the server; [calendar display helpers](app/utils/schedule.ts) are not. Both calendars are always rendered and CSS shows one of them, so a change to what a day shows belongs in the shared [marks](app/components/schedule/CalendarMarks.vue) and [day label](app/composables/useDayLabel.ts). The term shown is that of the selected day, not of the visible month. Deadlines come from [useDeadlines](app/composables/useDeadlines.ts), a source of its own: neither a failing calendar nor a failing Classroom hides the other, so the calendars keep the deadline dots when the classes cannot be loaded. The [download card](app/components/schedule/ScheduleExport.vue) with [useScheduleExport](app/composables/useScheduleExport.ts) is rendered twice as well: below the calendar on desktop, the last card on narrower screens. [useAccountCheck](app/composables/useAccountCheck.ts) starts this page and My courses again when another student has signed in, and sends them to the login page when nobody is. Exams are not connected yet. Days are JST `YYYY-MM-DD` strings, so a `Date` in local time must not be used for them. |
| Schedule data | [Schedule handler](server/api/schedule.get.ts) | [student-schedule](server/utils/student-schedule.ts) reads the calendars of the student and the shared KIC one. Without selected courses only the terms (`秋2期`) and research presentations (発表会) leave the shared calendar, and its failure is not reported. The [mapper](server/utils/schedule-mapper.ts) validates events and recognises classes by their title. [selected-classes](server/utils/selected-classes.ts) is the only filter for the classes of the shared calendar: it holds the rules for selected courses, day and night, and meeting links. The [export handler](server/api/schedule/export.get.ts) uses the same filter for the downloadable file: [schedule-export](server/utils/schedule-export.ts) decides what an event says, and [ics](server/utils/ics.ts) writes the format. The line `EXPORT_MARK` in the description tells an imported copy apart, so its older meeting link comes last; changing the line makes earlier copies unknown. All of them are free of Nuxt imports, so the [unit tests](test/unit/) run them directly. See the [schedule ADR](docs/architecture/adr/ADR-0005-schedule-data-source.md). |
| Deadlines data | [Deadlines handler](server/api/deadlines.get.ts) | [student-deadlines](server/utils/student-deadlines.ts) reads the active Classroom courses, and the [mapper](server/utils/deadline-mapper.ts) holds the rules: what counts as submitted, UTC to JST, 0:00 as `24:00` of the day before, and which links leave the server. The [model](shared/utils/deadlines.ts) also holds the 7 days an overdue assignment stays; the page applies it again with the current time. The dashboard widget can use the same endpoint. [Paging](server/utils/google-pages.ts) is shared with the schedule. |
| Course catalog | [getCourseCatalog](server/utils/course-catalog.ts) | The only way to read the [catalog file](server/data/kic-courses.json). The [parser](server/utils/course-parser.ts) validates it, and a [Nitro plugin](server/plugins/course-catalog.ts) runs that at startup. The [model](shared/utils/courses.ts) and the [period table](shared/utils/periods.ts) are shared with the client. Its days and periods are for display only: the track of a scheduled class follows from the time of its event. See the [catalog ADR](docs/architecture/adr/ADR-0006-course-catalog.md) and the yearly update in the [README](README.md#updating-the-course-catalog). |
| My courses | [Courses page](app/pages/settings/courses.vue) | Shows the catalog from [useCourses](app/composables/useCourses.ts) and the student's choice from [useCourseSelection](app/composables/useCourseSelection.ts), the only place in the app that loads and saves it. Leaving the page waits for a running save, so the schedule shows the new choice, and asks when there are unsaved changes; the way to `/login` is never held up, so signing out asks first, through the `portal:sign-out` hook of the [profile menu](app/components/layout/AppProfileMenu.vue). [Overlaps](shared/utils/course-overlaps.ts) of the selected courses are found from the usual timetable in the catalog and only warn. On the server, the [store](server/utils/course-selection-store.ts) is the only place that reads and writes it, and the [rules](server/utils/course-selection.ts) validate it. It is an encrypted cookie until PostgreSQL exists, see the [storage ADR](docs/architecture/adr/ADR-0007-course-selection-storage.md). The [selection model and catalog rules](shared/utils/course-selection.ts) are in `shared/`, so the server can use them. The key is the syllabus number; a course without one is shown but cannot be selected. |
| UI primitives and theme | [UI components](app/components/ui/), [stylesheet entry](app/assets/styles/main.scss) | The global stylesheet loads the Academic Clarity theme and base styles. Components consume semantic CSS variables. See the [design specification](docs/design/design.md), [styling ADR](docs/architecture/adr/ADR-0001-frontend-styling-architecture.md), and [icon ADR](docs/architecture/adr/ADR-0002-icon-library.md). |
| Localization | [Nuxt configuration](nuxt.config.ts), [Japanese messages](i18n/locales/ja/), [English messages](i18n/locales/en/) | Japanese is the default. The [i18n configuration](i18n/i18n.config.ts) sets English as the message fallback, and the [app root](app/app.vue) sets the document language. Both locales share URLs. See the [i18n ADR](docs/architecture/adr/ADR-0004-internationalisation.md). |

## Routes and Contracts

| Method and path | Entry point | Purpose and access |
| --- | --- | --- |
| `GET /` | [Dashboard page](app/pages/index.vue) | Dashboard. [Auth middleware](app/middleware/auth.ts) sends guests to sign-in. |
| `GET /schedule` | [Schedule page](app/pages/schedule.vue) | Class schedule from the student's calendars and selected courses. [Auth middleware](app/middleware/auth.ts) sends guests to sign-in. |
| `GET /settings/courses` | [Courses page](app/pages/settings/courses.vue) | Choice of the courses the student takes. Opened from the profile menu and from the hint on an empty schedule. [Auth middleware](app/middleware/auth.ts) sends guests to sign-in. |
| `GET /login` | [Login page](app/pages/login.vue) | Public Google sign-in. The OAuth handler and `$api` redirect here with an `error` query code, and the page shows a localized message for it. Unknown codes show the general sign-in error. |
| `GET /auth/google` | [Google OAuth handler](server/routes/auth/google.get.ts) | Public OAuth entry and callback. A session is created only for the configured Workspace domain. |
| `GET /debug/google` | [Google debug page](app/pages/debug/google.vue) | Development tool for manually checking the Google API client. The production config removes the page. |
| `GET /api/schedule?from&to` | [Schedule handler](server/api/schedule.get.ts) | Classes, day events and terms for up to 42 JST days, with selected courses, terms and research presentations taken from the shared KIC calendar. Requires a session, the Calendar scope and the `x-selection-owner` header (see `/api/me/courses`). Google failures use the [shared codes](shared/utils/google-errors.ts); a bad range is 400 `schedule_invalid_range`. |
| `GET /api/schedule/export` | [Export handler](server/api/schedule/export.get.ts) | `.ics` file with the classes of the selected courses from the shared KIC calendar, from today to March 31. Requires a session, the Calendar scope and the `x-selection-owner` header (see `/api/me/courses`). The header `x-schedule-incomplete: 1` means that meeting links may be missing. No file: 409 `schedule_export_no_courses`, 404 `schedule_export_empty`, or the [shared codes](shared/utils/google-errors.ts) when the KIC calendar fails. |
| `GET /api/deadlines` | [Deadlines handler](server/api/deadlines.get.ts) | Unsubmitted Classroom assignments with a due date, ahead or overdue for up to 7 days, ordered by due time; `incomplete` when something could not be read. Requires a session, the Classroom scopes for courses, coursework and submissions, and the `x-selection-owner` header (see `/api/me/courses`). Google failures use the [shared codes](shared/utils/google-errors.ts). |
| `GET /api/courses` | [Course list handler](server/api/courses/index.get.ts) | Every course of the catalog. Requires a session. |
| `GET /api/courses/[syllabusNumber]` | [Course handler](server/api/courses/[syllabusNumber].get.ts) | One course by syllabus number or, failing that, course code. Requires a session; an unknown course is 404 `course_not_found`. |
| `GET /api/me/courses` | [Selection handler](server/api/me/courses.get.ts) | The student's selected courses, `[{ syllabusNumber, track }]`. Requires a session. Empty for another account and after the academic year ends. For both methods, the `x-selection-owner` header must be the ID of the signed-in student, otherwise the answer is 409 `courses_account_changed`. |
| `PUT /api/me/courses` | [Selection handler](server/api/me/courses.put.ts) | Replaces the selection with the list in the body. Requires a session; a list that cannot be stored is 400 `courses_invalid_selection`. |
| `GET /api/debug/google` | [Google debug handler](server/api/debug/google.get.ts) | Authenticated development endpoint for Google user info, refresh, and scope checks. Can modify the caller's session. Returns 404 outside development. |
| `GET /api/debug/kic-classes?year` | [Class calendar export](server/api/debug/kic-classes.get.ts) | Development download of the shared KIC calendar for one academic year, to check the course catalog. Requires a session and the Calendar scope. Returns 404 outside development. |

Nuxt Auth Utils supplies the session read and clear endpoints. App calls to its own API can use [`$api`](app/plugins/google-api.ts), which forwards the session cookie during SSR and redirects to sign-in on a 401.

## Where to Change What

- **Add a portal page.** Start in [app/pages/](app/pages/). Set the appropriate layout and auth middleware, then update the [navigation definitions](app/utils/navigation.ts) if the page belongs in the menu.
- **Add a Google-backed endpoint.** Keep the handler in [server/api/](server/api/) and use the Google client and scope helpers from the module table. Map the provider response to an internal model before returning it. Follow the authentication ADR for widget loading.
- **Use a helper in both the app and the server.** Put it in [shared/utils/](shared/utils/). A file in `app/utils/` that imports a value from `shared/` by a relative path can work in development and still break the production build; run `npm run build` to check.
- **Add a translation.** Update matching keys in both locale directories. Register any new message files for both locales in Nuxt configuration.
