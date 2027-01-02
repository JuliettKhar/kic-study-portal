# ADR-0005: Schedule Data Source

## Status

Accepted

## Context

The Class Schedule page needs to know which classes are the student's (#52). The shared KIC calendar holds the classes of every course. Courses live partly in Classroom and partly in Moodle, Moodle has no confirmed API access, and the portal has no database to store a course selection yet.

Options considered:

- **Show the shared KIC calendar.** Always up to date, but shows every course to everyone.
- **Filter it by Classroom enrolment.** Not possible: courses that are only on Moodle would be missing.
- **Filter it by courses the student selects.** Needs storage for the selection (#57, #61).
- **Read the student's own calendars.** Works now with the `calendar.readonly` scope granted at sign-in.

## Decision

Classes come from the student's own Google calendars: classes copied from the KIC calendar, and teachers' calendars the student subscribes to. `GET /api/schedule` reads them with the student's token.

- **The shared KIC calendar is never read for classes**, even when the student subscribes to it. It is recognised by `runtimeConfig.public.classCalendarId`; with an empty ID the endpoint fails instead of showing every course.
- **A class is an event whose title has the KIC format** (`1290 M42: course / teacher`). The syllabus number may be missing, as in `M42: course`, but only in a calendar the student can edit. Other events are returned only from the primary calendar, so a teacher's private events do not show up.
- **The same class in two calendars is returned once**, matched by course code and start time. Two different syllabus numbers are two classes. The copy with a meeting link wins.
- **A failing calendar does not fail the response.** It is marked `incomplete`, and the page says that classes may be missing.
- **Meeting links** are returned only for `https://meet.google.com` and `https://*.zoom.us`.
- **Nothing is stored or logged.** Google is asked only for the fields the mapper reads, and the answer is sent with `Cache-Control: private, no-store`. The browser keeps opened months in memory only until the student leaves the page.

## Consequences

- The student has to copy their classes once; until then the page is empty and explains how.
- Copied events do not receive later changes of time, room or cancellation. Adding selected courses from the shared calendar would fix that; its rules are still open in #52.
- Exams need the course catalog (#58), deadlines the coursework endpoint (#18).
