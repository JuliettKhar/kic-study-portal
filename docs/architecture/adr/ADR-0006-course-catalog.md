# ADR-0006: Course Catalog

## Status

Accepted

## Context

The portal needs course details that Google Calendar and Classroom do not provide: term, usual timetable, Moodle page, syllabus (#42, #58). Moodle has no confirmed API access and the portal has no database. A student's published Notion database `授業データ` holds most of this data, but it is a personal note that can change or disappear.

## Decision

- **The catalog is a reviewed JSON file in the repository**, `server/data/kic-courses.json`. It was copied from Notion once; Notion is never called at runtime. `notionUrl` is only a link for the student.
- **`getCourseCatalog()` is the only way to read it**, so the source can move to a database or Moodle without touching the callers.
- **The file is validated at startup.** Invalid data stops the server, and a unit test checks the committed file in CI. Unknown fields are refused, because the repository is public: meeting links, staff contacts and personal notes must not get in.
- **Days and periods come from the KIC class calendar, not from Notion.** Notion has one list of periods for both tracks, last filled in for 2024, and several courses differ from the calendar. The catalog keeps day (昼) and night (夜) apart.
- **Days and periods are for display only.** Whether a class on the schedule is a day or a night one follows from the time of its event.
- **`academicYear` tells for which year the timetable was last checked.** It is not an expiry date: an older record is still shown.
- **Both endpoints require a session**, like the rest of the portal API.

## Consequences

- An update is a pull request, described in the README.
- A timetable change during the year does not reach the catalog; the schedule page reads the live calendar and is not affected.
- Links to Notion break if its author unpublishes the database.
