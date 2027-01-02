# ADR-0005: Schedule Data Source

## Status

Accepted

## Context

The Class Schedule page needs to know which classes are the student's (#52). The shared KIC calendar holds the classes of every course. Courses live partly in Classroom and partly in Moodle, and Moodle has no confirmed API access.

Options considered:

- **Show the shared KIC calendar.** Always up to date, but shows every course to everyone.
- **Filter it by Classroom enrolment.** Not possible: courses that are only on Moodle would be missing.
- **Filter it by courses the student selects.** Needs storage for the selection, which came later (#57, #61, ADR-0007).
- **Read the student's own calendars.** Works now with the `calendar.readonly` scope granted at sign-in.

## Decision

`GET /api/schedule` combines two sources, both read with the student's token:

- **Courses selected in My courses come from the shared KIC calendar.**
- **Terms (春1期 … 秋3期) come from the shared KIC calendar too**, for every student.
- **So do research presentations (発表会)**, for every student.
- **All other classes come from the student's own Google calendars:** classes copied from the KIC calendar, and teachers' calendars the student subscribes to.

### Selected courses

- **The shared calendar decides date, time, room and delivery.** Copies do not receive later changes, so they would show a moved class at its old time. Events of the same course in other calendars are not shown; they add only the meeting link, and the link to open the student's own copy when a meeting link is still missing.
- **Day (昼) or night (夜) follows from the start time**, and only for a course that has both in the catalog: from 16:50 it is a night class. A course with one track shows every class, because F30 and G41 also have single evening classes.
- **A link is matched by course and JST day**, not by time, so the copy of a moved class still gives its link. The course is recognised by its code when the student's event has no syllabus number. When there are day and night classes on that day, only a link of the same track is taken.
- **Exception: courses without days in the catalog.** The school publishes no classes for some courses (in 2026: G91, S51, 特定課題研究A and B). When the shared calendar was read and has no class of such a course in the requested range, the student's own events are shown. 特定課題研究A and B have no course code, so their events do not have the class title format and appear as events of the day, selected or not. A course with days has no exception: a class missing from the shared calendar is not shown, even if the student has a copy.
- **When the shared calendar fails, nothing is concluded from it.** Selected courses are shown from the student's own calendars, and the answer is `incomplete`. This also applies to the exception above.
- **A selected course that is no longer in the catalog counts as not selected.** So does one saved without a track that has both tracks now, until the student chooses one.

### Terms and presentations

- **A term is an all-day event whose title is exactly a term of the course catalog**, e.g. `秋2期`. Google's end date is the day after the last one, so it does not belong to the term. Days between two terms have none.
- **Research presentations (発表会) are shown to every student** as events of the day, with or without selected courses. They are recognised by this word in the title, e.g. `特定課題研究A 成果発表会` or `【春】中間審査発表会`. Not every title names a course, so they cannot be tied to the selection; the title says whom they are for.
- **Without selected courses, terms and presentations are all that leaves the shared calendar.** Its classes and other events, e.g. holidays and guidance, are dropped on the server.
- **Without selected courses, the shared calendar does not decide whether the answer is complete.** If it fails, only the term and the presentations are missing and nothing is reported. If none of the student's own calendars can be read, the request fails even when the shared one was read.

### Download as an `.ics` file

`GET /api/schedule/export` returns the classes as a file for other calendar apps (#76). Writing to Google Calendar instead would need a write scope and a new consent from every student (ADR-0003).

- **Only classes of selected courses from the shared KIC calendar**, by the same filter as on the page. Classes from the student's own calendars would be duplicated when the file is imported back, so courses without classes in the shared calendar are missing in the file too.
- **From today (JST) to March 31 of the academic year.** The server sets the days; the limit of 42 days of `/api/schedule` stays as it is.
- **The title keeps the KIC format** (`1290 M42: course / teacher`). The schedule therefore recognises an imported class and does not show it twice, whichever calendar it was imported into. If the course is no longer selected, the imported classes count as the student's own and stay until they are deleted.
- **A line in the description marks the class as exported.** Its meeting link is from the day of the download, so the link of any other event of that class wins, including the one of the shared calendar. Without another link it is used, because the student may have added it there.
- **The `UID` is a hash of the ID of the Google event.** It stays the same when the class is moved, and it is not the `UID` of the KIC event. An event that the school deletes and creates again gets a new one.
- **Without the shared calendar there is no file**, because it would be incomplete. When only the student's own calendars fail, the file is sent with the header `x-schedule-incomplete`, and the page says that meeting links may be missing.
- **The file is written by our own code**, in UTC and without a dependency: it needs only a few properties of RFC 5545.

### General rules

- **The shared KIC calendar is never shown unfiltered.** Without a selection only its terms and presentations are used, and it is skipped among the student's calendars even when they subscribe to it. It is recognised by `runtimeConfig.public.classCalendarId`; with an empty ID the endpoint fails instead of showing every course.
- **A class is an event whose title has the KIC format** (`1290 M42: course / teacher`). The syllabus number may be missing, as in `M42: course`, but only in a calendar the student can edit. Other events are returned only from the primary calendar, so a teacher's private events do not show up.
- **The same class in two calendars is returned once**, matched by course code and start time. Two different syllabus numbers are two classes. The copy with a meeting link wins.
- **A failing calendar does not fail the response.** It is marked `incomplete`, and the page says that classes may be missing.
- **Meeting links** are returned only for `https://meet.google.com` and `https://*.zoom.us`.
- **Nothing is stored or logged.** Google is asked only for the fields the mapper reads, and the answer is sent with `Cache-Control: private, no-store`. The browser keeps opened months in memory only until the student leaves the page.

## Consequences

- Every schedule request reads the shared calendar, also for students without selected courses. Their classes wait for it: a calendar that does not answer holds the page for 10 seconds, the timeout of one Google request. That is one request per 250 events, and the busiest month of 2026 has 50.
- The student has to select their courses or copy their classes once; until then the page is empty and explains how.
- A downloaded file is a snapshot: later changes do not reach the imported classes.
- Copied events of courses that are not selected do not receive later changes of time, room or cancellation.
- A day class that is moved to the evening, for a course with both tracks, is shown to the night students and not to the day ones: the calendar names no track.
- Exams need the course catalog (#58), deadlines the coursework endpoint (#18).
