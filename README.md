# KIC Study Portal

KIC Study Portal is a student project that provides a unified view of course schedules, course information, assignments, and announcements.

The project is built with **Nuxt 4**, **Vue 3**, and **TypeScript**.

---

## Getting Started

### Requirements

Before starting, make sure you have:

- **Node.js 22**
- **npm**
- **Git**

Check that they are installed:

```bash
node --version
npm --version
git --version
```

The Node.js version should start with:

```text
v22.
```

The required Node.js version is also defined in `.nvmrc`.

### If Node.js is not installed

Follow the official installation instructions for your operating system:

- [Install Node.js and npm](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm)
- [Node.js downloads](https://nodejs.org/en/download)

Using a Node.js version manager is recommended.

### If Git is not installed

Follow the official Git installation instructions for your operating system:

- [Install Git](https://git-scm.com/install/)

After installation, run the version commands above again.

---

### Figma MCP

Figma is the source of truth for the project's UI designs.

Before working on Figma-based UI tasks, connect the official Figma MCP
server to your coding agent.

Setup instructions depend on the agent you use:

- [Claude Code + Figma MCP](https://help.figma.com/hc/en-us/articles/39888612464151-Claude-Code-and-Figma-Set-up-the-MCP-server)
- [Codex + Figma MCP](https://help.figma.com/hc/en-us/articles/39888629089175-Codex-and-Figma-Set-up-the-MCP-server)
- [Figma MCP setup for other clients](https://help.figma.com/hc/en-us/articles/39216419318551-Get-started-with-the-Figma-MCP-server)

Use the **remote Figma MCP server** unless you specifically need the
desktop server.

---

## Setup

### 1. Clone the repository

```bash
git clone git@github.com:JuliettKhar/kic-study-portal.git
cd kic-study-portal
```

### 2. Install dependencies

This project uses **npm**.

```bash
npm install
```

Do not use Yarn, pnpm, or Bun for this repository.

### 3. Configure Google sign-in

`/` redirects to `/login`, so the app needs your own OAuth client. Consent screen, scopes and
enabled APIs are already configured in the shared `KIC Study Portal` Cloud project — you only
add a client of your own. Credentials are never shared through the repo.

1. Ask a maintainer for access to the project. In [Google Cloud Console](https://console.cloud.google.com)
   under **IAM & Admin → IAM → Grant access** they grant your `@kic.ac.jp` account two roles:
   **OAuth Config Editor** to manage OAuth clients, and **Viewer** to read the project.

   If the Clients page says "You need additional access", sign out of Google and back in before
   asking for more roles: a session opened before the roles were granted keeps the old
   permissions, and the message looks identical to genuinely missing access.
2. Select `KIC Study Portal` in the project picker at the top of the console, then go to
   **APIs & Services → OAuth consent screen → Clients → Create client**: type **Web application**,
   name it after yourself, redirect URI `http://localhost:3000/auth/google`, origins left empty.
   Copy the client ID and secret — the secret is shown once.

   Leave Audience, Data Access and the enabled APIs alone: they are project-wide and already set.
3. Fill in your `.env`. Every value here is personal, including the session password:

```bash
cp .env.example .env
openssl rand -base64 32   # value for NUXT_SESSION_PASSWORD
```

Troubleshooting: a redirect to `/login?error=domain` means the account is outside the allowed
domain — the dev server log prints the rejected and the expected one. An empty
`NUXT_AUTH_ALLOWED_DOMAIN=` causes it too, as it overrides the default instead of falling back.

The class schedule shows the courses you select in My courses (`/settings/courses`) and the classes in your own Google
calendars, so select a course or copy a class there to see data.
`NUXT_PUBLIC_CLASS_CALENDAR_ID` overrides the ID of the shared KIC calendar; the default works for everyone.
Its deadlines panel shows your unsubmitted Google Classroom assignments. `NUXT_PUBLIC_MOODLE_URL` overrides the
Moodle address linked there.

Flow and scopes: `docs/architecture/adr/ADR-0003-authentication.md`. Schedule source:
`docs/architecture/adr/ADR-0005-schedule-data-source.md`.

### 4. Start the development server

```bash
npm run dev
```

The application will be available at:

[http://localhost:3000](http://localhost:3000)

### Debug tools (development only)

`/debug/google` checks the Google API client after signing in: token refresh, missing scopes,
revoked access and the redirect to `/login`. The page is removed from production builds and its
API (`/api/debug/google`) answers 404 there. Steps and expected results: issue #37, "Manual testing".

`/api/debug/kic-classes?year=2026` downloads the shared KIC class calendar of an academic year as JSON:
title, start and end of every event. Sign in first. It answers 404 in production builds. Do not commit the file.

---

## Development Workflow

All development should be done on a separate branch.

Do not work directly on `main`.

### 1. Update your local `main`

Before starting a new task:

```bash
git switch main
git pull
```

### 2. Create a branch

Create a short, descriptive branch for your task:

```bash
git switch -c feature/course-list
```

Examples:

```text
feature/course-list
fix/mobile-navigation
chore/update-ci
docs/update-readme
```

### 3. Understand the task before coding

Before making changes:

- read the task or issue;
- inspect the relevant existing code;
- read relevant documentation if the task affects architecture or integrations.

If you are using an AI coding agent, ask it to use the `implement-task` skill:

```text
Use the `implement-task` skill to implement this task.
```

The agent should inspect the existing implementation before changing code.

Do not accept AI-generated code without reviewing it.

### 4. Implement and verify

During development, supported lint issues can be fixed automatically with:

```bash
npm run lint:fix
```

Format the code with:

```bash
npm run format
```

Before considering the implementation complete, run:

```bash
npm run check
npm test
npm run build
```

`npm run check` verifies:

- ESLint;
- Prettier formatting;
- TypeScript / Nuxt type checking.

Do not ignore failing checks.

### 5. Self-review your changes

Before creating a Pull Request, inspect your changes:

```bash
git status
git diff
```

Check that:

- only task-related files were changed;
- there is no debug or temporary code;
- no secrets or `.env` files were added;
- unrelated code was not refactored;
- no unnecessary dependencies were introduced;
- the requested behavior actually works.

### 6. Run AI code review

For non-trivial changes, ask your coding agent to perform an independent review:

```text
Use the `code-review` skill and the reviewer role to independently review
```

Resolve all `BLOCKER` and `MAJOR` findings before requesting human review, or explicitly document why a finding was not resolved.

AI review does **not** replace human review.

### 7. Commit your changes

```bash
git add .
git commit -m "feat: add course list"
```

Keep commits focused on the task.

Common commit prefixes:

| Prefix      | Use for                                        |
| ----------- | ---------------------------------------------- |
| `feat:`     | New functionality                              |
| `fix:`      | Bug fixes                                      |
| `refactor:` | Internal code changes without behavior changes |
| `docs:`     | Documentation                                  |
| `chore:`    | Tooling and project maintenance                |

### 8. Push your branch

```bash
git push -u origin feature/course-list
```

### 9. Create a Pull Request

Open a Pull Request into `main`.

Complete the Pull Request template, including:

- what changed;
- why it was changed;
- verification;
- self-review;
- AI review result;
- screenshots for UI changes when relevant.

GitHub Actions will automatically run the project quality checks.

Do not merge a Pull Request while required CI checks are failing.

### 10. Human review and merge

Another team member reviews the Pull Request before it is merged.

The normal development flow is:

```text
Task
  ↓
Feature branch
  ↓
Implementation
  ↓
Self-review
  ↓
npm run check + npm test + npm run build
  ↓
AI code review
  ↓
Pull Request
  ↓
GitHub Actions
  ↓
Human review
  ↓
Merge to main
```

`main` is protected and should always remain in a working state.

---

## Updating the course catalog

`server/data/kic-courses.json` holds the courses behind `GET /api/courses`. Update it once a year, around
April, when the class calendar and the Moodle course pages of the new academic year (April 1 – March 31) exist.
Why it is a file: `docs/architecture/adr/ADR-0006-course-catalog.md`.

1. **Days and periods: compare them with the [KIC class calendar](https://calendar.google.com/calendar/embed?src=kic.ac.jp_7ua3vkq97tjm0s5i37cr46bhv0%40group.calendar.google.com&ctz=Asia%2FTokyo), not with Notion.**
   The Notion database has one list of periods for both tracks, and it is out of date. Search the calendar for each
   syllabus number or course code, or download the year with `/api/debug/kic-classes` (see "Debug tools"):
   - a class that starts in period 5 or later belongs to the night track (`weekdaysNight`, `periodsNight`), any other
     to the day track (`weekdaysDay`, `periodsDay`);
   - a track has at least four classes; fewer are single classes moved to another time, not a track of their own;
   - list a weekday only when the track has at least two classes on it: a single one is a moved class;
   - take the periods most classes of the track have; the last class is often shorter. The period table is in
     `shared/utils/periods.ts`;
   - when a course is not in the calendar, leave the weekdays empty and the periods `null`, even if it had them last year.
2. **Moodle:** replace `moodleUrl`. Every course gets a new page each year.
3. **Syllabi:** compare the new PDFs with the stored data (name, teacher, term, number of sessions) and change only
   what differs. Grading, exam sessions and guest teachers are optional; a person has to check them before they are
   added, because text comes out of the PDF tables in the wrong order.
4. Set `academicYear` of every course to the year whose calendar you compared, e.g. 2026 for April 2026 – March 2027.
5. Run `npm test`. It names the record and the field when something is invalid, and the server refuses to start
   with such a file.

The repository is public: do not add meeting links, staff contacts or personal notes. Unknown fields are refused.

---

## Available Commands

| Command                | Purpose                                 |
| ---------------------- | --------------------------------------- |
| `npm run dev`          | Start the local development server      |
| `npm run lint`         | Run ESLint                              |
| `npm run lint:fix`     | Automatically fix supported lint issues |
| `npm run format`       | Format files with Prettier              |
| `npm run format:check` | Check formatting                        |
| `npm run typecheck`    | Run Nuxt / TypeScript type checking     |
| `npm run check`        | Run lint, formatting, and type checks   |
| `npm test`             | Run the unit tests in `test/unit/`      |
| `npm run build`        | Create a production build               |
| `npm run preview`      | Preview the production build locally    |

---

## Architecture

Architecture documentation is stored under:

```text
docs/architecture/
```

Architecture Decision Records (ADRs) are stored under:

```text
docs/architecture/adr/
```

Significant architecture decisions should be discussed before implementation.

Do not introduce new architectural patterns, external services, major dependencies, or changes to data ownership as part of an unrelated task.

---

## Environment Variables

Local environment variables belong in:

```text
.env
```

Files containing local environment values or secrets must never be committed.

When new environment variables are introduced, document their names in:

```text
.env.example
```

Never put real credentials or secrets in `.env.example`.

---

## Pull Requests and CI

Changes to `main` should go through a Pull Request.

GitHub Actions automatically verifies:

```text
lint
formatting
typecheck
production build
```

All required checks must pass before merge.

The Pull Request author is also expected to complete the self-review and AI review sections in the Pull Request template.

---

## Production Build

Build the application locally with:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

---

## Documentation

- [Nuxt Documentation](https://nuxt.com/docs)
- [Vue Documentation](https://vuejs.org/guide/introduction.html)
- [TypeScript Documentation](https://www.typescriptlang.org/docs/)
- [Node.js Documentation](https://nodejs.org/docs/latest-v22.x/api/)
- [Git Documentation](https://git-scm.com/doc)
