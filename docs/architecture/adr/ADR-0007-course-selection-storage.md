# ADR-0007: Course Selection Storage

## Status

Accepted

## Context

Students choose the courses they take (#57), and the schedule needs the choice on the server (#52). The portal has no database yet; PostgreSQL is planned.

Options considered:

- **The session cookie.** Already holds the Google tokens, is limited to about 4 KB, and is lost on sign-out.
- **`localStorage`.** Would have to be sent with every schedule request, and any script on the page could read it.
- **A database table.** Right in the long term, but needs a database, migrations and hosting for it first.
- **A cookie of its own.**

## Decision

**Now: a separate encrypted cookie, `kic-courses`. Later: PostgreSQL**, so that the selection follows the student across devices.

- **One module reads and writes it**, `server/utils/course-selection-store.ts`. Moving to the database replaces that file; `GET` and `PUT /api/me/courses` and the schedule do not change.
- **The cookie is sealed with `NUXT_SESSION_PASSWORD`** and is `httpOnly`, `secure` and `SameSite=Lax`, like the session.
- **It holds the owner's Google ID.** Another account gets an empty selection.
- **Every request for a student's data (courses, schedule, deadlines, `.ics`) names the student the page was opened for**, in the `x-selection-owner` header. A tab that one student left open sends the cookies of the next one; the server answers it with 409, so nothing is shown in, or saved to, another account. When somebody comes back to an open tab of the schedule or My courses, the page also compares the signed-in account. It starts again if it is another one and goes to the login page if nobody is signed in, without a question about unsaved courses.
- **It is kept until March 31, also after sign-out.** Courses are chosen anew each academic year. The server checks the year stored inside, and does not rely on the browser to delete the cookie.
- **Reading never writes the cookie.** A schedule request running next to a save could otherwise overwrite the new selection.
- **At most 50 courses.** The 33 courses that can be selected take about 2.3 KB, and 50 about 3.2 KB. A unit test checks both against the limit of 4 KB.
- **`PUT` checks courses and tracks against the catalog, but accepts an entry that is already stored.** A course that left the catalog, or changed its tracks, must not block saving the others.

## Consequences

- On another device or browser the courses have to be selected again.
- A browser keeps one selection. When two students share a computer, they do not see each other's courses, but saving replaces the other one's selection. One cookie per student would pile up in the browser.
- With two tabs open, the last save wins.
- Changing `NUXT_SESSION_PASSWORD` loses the stored selections.
