# Brightspace LE API (bookmarklet reference)

Working notes for **same-origin, session-cookie** calls to Brightspace Valence / Learning Environment APIs from CourseLink bookmarklets. Use this when designing bulk tools like **Discussion After End**.

Official docs: [Valence Developer Platform](https://docs.valence.desire2learn.com/) · [HTTP routing table](https://docs.valence.desire2learn.com/http-routingtable.html)

---

## How bookmarklets get API access

No separate OAuth app is required for in-browser ops on CourseLink.

1. The bookmarklet runs on `courselink.uoguelph.ca` (or another Brightspace host in URL roots).
2. `fetch('/d2l/api/le/...', { credentials: 'include' })` sends the user’s existing LMS session cookies.
3. The call succeeds only if **that user’s role** can perform the action in that org unit (course).

```js
const res = await fetch(
  `/d2l/api/le/1.75/${ou}/discussions/forums/`,
  { credentials: 'include', headers: { Accept: 'application/json' } }
);
```

**Implications**

| Point | Detail |
|---|---|
| Auth | Browser session only — works while signed in |
| Scope | Whatever the signed-in role can manage |
| Host | Must be same-origin (or CORS will block); run on the LMS |
| Version | Prefer a version that CourseLink still accepts (we’ve used `1.75` successfully) |
| Bodies | Many `PUT`s need a **full** update object, not a partial patch |

This is different from a registered Valence app (OAuth2 + scopes). Bookmarklets piggyback the interactive session.

---

## Shared availability model

Several tools share the same availability-type enum (`AVAILABILITY_T`):

| Value | Name | Typical “After end” UX |
|---|---|---|
| `0` | AccessRestricted | Title may show; topic/item not openable / content locked |
| `1` | SubmissionRestricted | Can open & read; cannot submit / post / attempt |
| `2` | Hidden | Hidden after the end date |

Fields commonly appear as:

- `StartDate` / `EndDate` (UTC ISO strings, or `null`)
- `StartDateAvailabilityType` / `EndDateAvailabilityType`

**Discussion After End** only changes `EndDateAvailabilityType` on topics that already have an `EndDate`.

---

## Proven pattern: Discussion After End

Shipped bookmarklet id: `discae1` · source draft: `../drafts/discussion_after_end.js` (local) · library: `bookmarklets.json`

| Step | API |
|---|---|
| List forums | `GET /d2l/api/le/{ver}/{ou}/discussions/forums/` |
| List topics | `GET .../discussions/forums/{forumId}/topics/` |
| Read one | `GET .../topics/{topicId}` |
| Update | `PUT .../topics/{topicId}` with `CreateTopicData`-shaped body |

**PUT gotchas we hit**

- Send a full body (name, description `{ Type, Content }`, flags, calendar fields, etc.).
- Keep `GroupTypeId` when the topic already has group associations (sending `null` errors).
- Availability types as strings (`"0"` / `"1"`) worked with LE `1.75`.
- Include `ScoringType`, `IsLocked`, `DisplayInCalendar`, `DisplayUnlockDatesInCalendar`, `RatingType: null` as in the draft.

Docs: [Discussions](https://docs.valence.desire2learn.com/res/discuss.html)

---

## Inventory by tool (same LE surface)

Anything under `/d2l/api/le/(version)/(orgUnitId)/...` is a candidate for the same session pattern. Below is a practical ops-focused map — not every route.

### Discussions — `.../discussions/`

| Capability | Notes |
|---|---|
| Forums / topics CRUD | List, get, put, create, delete |
| Dates + availability types | Start/end + Access / Submission / Hidden |
| Group restrictions | Separate group-restriction routes |
| Posts / threads | Read/write posts, pin, ratings, approval |

**Bookmarklet ideas:** bulk after-end type (done), bulk unlock dates, hide/show topics, copy topic settings across offerings.

### Dropbox / Assignments — `.../dropbox/`

| Capability | Notes |
|---|---|
| Folders list / get / put | Assignment settings |
| Availability block | `Availability: { StartDate, EndDate, StartDateAvailabilityType, EndDateAvailabilityType }` |
| Categories | Organize folders |
| Special access | Per-user exceptions |
| Submissions / feedback | Prefer **paged** submission routes for large classes |

Docs: [Dropboxes](https://docs.valence.desire2learn.com/res/dropbox.html)

**Bookmarklet ideas:** bulk after-end type on assignments, shift due/end dates, report folders still on access-restricted.

### Quizzes — `.../quizzes/`

| Capability | Notes |
|---|---|
| Quiz list / get / put | Properties including dates / availability (version-dependent shape) |
| Questions / sections / pools | Structure editing |
| Attempts | Read attempts |
| Special access | Per-user quiz exceptions |
| Import / move | Advanced |

Docs: [Quizzes](https://docs.valence.desire2learn.com/res/quiz.html)

**Bookmarklet ideas:** inventory quiz availability, bulk special-access windows, audit “Restrict IP / LockDown” adjacent settings where exposed (some LockDown bits still live outside Valence — see UI automation bookmarklets).

### Content — `.../content/`

| Capability | Notes |
|---|---|
| TOC / modules / topics | Structure and properties |
| Dates + availability types | Same enum as discussions |
| File / link topics | Metadata updates |

Docs: [Course content](https://docs.valence.desire2learn.com/res/content.html)

**Bookmarklet ideas:** bulk content after-end type, find modules missing dates, publish/hide sweeps.

### Grades — `.../grades/`

| Capability | Notes |
|---|---|
| Grade objects / categories | Create/update structure |
| Grade values | Enter / read scores |
| Schemes | Grade schemes |

Docs: [Grades](https://docs.valence.desire2learn.com/res/grade.html)

**Bookmarklet ideas:** audit unlinked assessments, bulk category weights (carefully), export-style inventories.

### News — `.../news/` (and related)

Announcements list/create/update — useful for templated starter posts (we already automate some of this via UI).

### Calendar — `.../calendar/` (and related)

Course events; often overlaps with “display in calendar” flags on activities.

### Groups — under LE / LP group routes

Categories, enrollments, restrictions — useful with discussion topic `GroupTypeId` / dropbox group submissions.

### Rubrics — mix of LE + Siren UI

Listing/reading rubrics may be API-friendly; the **Edit Structure** experience is heavily web-component + Siren (our Rubric Fill / Rubric Points bookmarklets drive the DOM). Prefer API for inventory; prefer DOM for rich editor fills.

### Classlist / org structure — often `/d2l/api/lp/...`

Learning Platform APIs (users, enrollments, org units). Same cookie pattern on-host; different path prefix (`lp` vs `le`).

---

## When to use API vs UI automation

| Prefer **LE API** | Prefer **DOM / multi-hop UI** |
|---|---|
| Bulk property changes with clear JSON fields | Tools with no/poor Valence coverage |
| Inventory / audit across a course | Third-party LTI (Respondus LockDown dashboard) |
| Same setting on many items (dates, availability) | Complex wizards (Copy Components pickers) |
| Fast, no page navigation | Flows that must click through confirmation UIs |

Existing UI-driven examples: Course Roll Over, Import Shared Modules, LockDown Fix It All, Map Course, Turnitin re-enable.

---

## Practical checklist for a new API bookmarklet

1. Confirm OU from URL or `[data-global-context]`.
2. `GET` list → show a **modal** (select targets + options) before mutating.
3. `GET` each item before `PUT`; merge only the fields you intend to change.
4. Preserve association fields (`GroupTypeId`, grade links, etc.).
5. Toast progress; summarize ok / skipped / failed.
6. Tell the user to refresh the tool page — list UIs often cache labels.
7. Keep the maintainable source under `drafts/` and sync into `bookmarklets.json`.

---

## CourseLink-specific notes

- Origin used in shipped scripts: `https://courselink.uoguelph.ca`
- Library refresh (☁ / Update library) pulls `bookmarklets.json` from GitHub `main` — **no extension version bump** required for new bookmarklets.
- Never commit session tokens, personal cookies, or student PII into the repo.

---

## Quick link map

| Resource | Doc |
|---|---|
| Routing table | https://docs.valence.desire2learn.com/http-routingtable.html |
| Discussions | https://docs.valence.desire2learn.com/res/discuss.html |
| Dropbox | https://docs.valence.desire2learn.com/res/dropbox.html |
| Quizzes | https://docs.valence.desire2learn.com/res/quiz.html |
| Content | https://docs.valence.desire2learn.com/res/content.html |
| Grades | https://docs.valence.desire2learn.com/res/grade.html |
| API properties / availability enum | https://docs.valence.desire2learn.com/res/apiprop.html |

---

## Changelog (this doc)

| Date | Note |
|---|---|
| 2026-12-04 | Initial inventory after Discussion After End (session LE API + availability types) proved out on CourseLink |
