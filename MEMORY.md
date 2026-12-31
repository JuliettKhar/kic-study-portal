# Project Memory

Read [Project Map](PROJECT_MAP.md) for entry points, routes, and change locations.
Use [AGENTS.md](AGENTS.md) for engineering rules and the [ADRs](docs/architecture/adr/) for decisions.
Keep only context that is still true. Remove outdated notes instead of collecting history, and move lasting architectural decisions to ADRs.

## Current State

- The Nuxt portal has Google Workspace sign-in and a protected dashboard. The dashboard uses sample class and deadline data and placeholder cards.
- The Google API client supports scope checks and token refresh. Calendar and Classroom data are planned for student-facing features.
- Moodle integration and PostgreSQL persistence are planned. Moodle Web Services access remains unconfirmed: do not assume API access exists.
- Automated application tests have not been introduced. [CI](.github/workflows/ci.yml) runs lint, formatting, type checking, and the production build.

## Constraints and Open Questions

- External systems remain authoritative for the data they own. Normalize provider payloads at the server boundary.
- The authoritative source for student course enrollment and the cross-system course mapping still need to be established.
- Which Google Workspace administrator restrictions apply to portal sign-in and consent for Calendar and Classroom scopes?
