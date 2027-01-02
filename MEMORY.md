# Project Memory

Read [Project Map](PROJECT_MAP.md) for entry points, routes, and change locations.
Use [AGENTS.md](AGENTS.md) for engineering rules and the [ADRs](docs/architecture/adr/) for decisions.
Keep only context that is still true. Remove outdated notes instead of collecting history, and move lasting architectural decisions to ADRs.

## Current State

- The Nuxt portal has Google Workspace sign-in, a protected dashboard, a class schedule page and a page to choose courses (`/settings/courses`). The schedule takes selected courses, the terms and research presentations (発表会) from the shared KIC calendar and all other classes from the student's own Google calendars; the classes of selected courses can be downloaded as an `.ics` file (import into a real Google Calendar not checked yet); its deadlines panel shows unsubmitted Google Classroom assignments, and its exam panel is not connected yet. The dashboard uses sample data and placeholder cards. The course choice is stored in an encrypted cookie per browser until March 31; PostgreSQL is planned to replace it (ADR-0007). The schedule page follows its tablet and mobile mockups except for what has no data source: week number, semester, exam period, and the quick links row that waits for #9.
- The Google API client supports scope checks and token refresh. Classroom gives the deadlines on the schedule page; the dashboard widget still shows sample data. On the one real account checked every assignment was submitted and had a due time, so the state of an attached but not submitted file and a due date without a time follow Google's documentation only.
- Moodle integration and PostgreSQL persistence are planned. Moodle Web Services access remains unconfirmed: do not assume API access exists.
- The course catalog API serves a JSON file from the repository. Grading, exam sessions and guest teachers are in the model but not filled in. Days and periods were checked against the class calendar of academic year 2026. G91 and S51 have none, because they are not in it. Moodle links are still those of 2025, and the teachers of F60 and M21 are deliberately kept as in Notion, although the calendar names 平石（石野）.
- Unit tests in `test/unit/` cover the schedule mapping, the `.ics` file, the deadlines, the rules for selected courses, their overlaps and the course catalog and run in Node's built-in test runner; there are no component or browser tests. Test files are not type-checked, because `@types/node` is not installed. [CI](.github/workflows/ci.yml) runs lint, formatting, type checking, unit tests, and the production build.

## Constraints and Open Questions

- External systems remain authoritative for the data they own. Normalize provider payloads at the server boundary.
- The authoritative source for student course enrollment and the cross-system course mapping still need to be established.
- Which Google Workspace administrator restrictions apply to portal sign-in and consent for Calendar and Classroom scopes?
