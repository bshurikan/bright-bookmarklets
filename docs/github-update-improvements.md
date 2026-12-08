# GitHub update UX improvements

**Status:** Implemented in extension **1.3.4** (force cache-bust, sidebar-open throttled check, library toast, explicit reload after apply).  
**Context:** After pushing `bookmarklets.json`, a sidebar ☁ update could briefly report “Already up to date” because `raw.githubusercontent.com` may still serve the previous file.

Library sync is **content-hash based** (no version field in JSON). Extension zip updates are separate (GitHub Releases vs `manifest.json`).

---

## Goals

1. Make force Check / Update less likely to see a stale raw file right after a push.
2. Surface library updates more clearly in the sidebar (badge is easy to miss).
3. Proactively check when the sidebar is used, not only on the daily alarm.
4. Keep apply **confirm-gated** - never auto-overwrite local library edits.
5. After a successful apply, guarantee the sidebar list refreshes without a full page reload.

Non-goals for this pass: push-to-GitHub from the extension, configurable repo URL, auto-install of unpacked extension zips.

---

## Current behavior (reference)

| Piece | Behavior |
|---|---|
| Remote library | Hardcoded `https://raw.githubusercontent.com/bshurikan/bright-bookmarklets/main/bookmarklets.json` |
| Detect change | FNV-1a content hash vs `bml_github_sync.contentHash` |
| Daily alarm | `bml_github_check` - check-only for library + extension release (`apply: false`) |
| Sidebar ☁ | `BML_GITHUB_CHECK` (`force: true`) → confirm → `BML_GITHUB_UPDATE` (`force: true`) |
| Library alert UI | ☁ gets `.update` class + title when `updateAvailable`; **no toast** |
| Extension alert UI | Settings gear highlights + toast when sidebar open (`bml_extension_update`) |
| After apply | Relies on `chrome.storage.onChanged` for `bml_data` → `renderGroups()` |

Key files: `github-sync.js`, `extension-update.js`, `background.js` (alarms + message handlers), `content.js` (☁ + storage listeners), `options.js` (Settings Check / Update UI).

---

## Proposed changes

### 1. Cache-bust force fetches

In `bmlFetchGithubBookmarkletsText` (or callers when `force: true`):

- Append a query param such as `?t=<Date.now()>` to the raw URL on forced Check/Update.
- Keep `cache: 'no-store'` and continue skipping `If-None-Match` when `force` is set.
- Do **not** cache-bust the quiet daily alarm unless needed (etag / normal fetch is fine there).

Acceptance: immediately after a known `main` content change, force Check from a long-lived tab reports `updateAvailable: true` more reliably than today.

### 2. Check when the sidebar opens (throttled)

When the sidebar opens (or first becomes visible on an allowed root):

- If `bml_github_sync.lastCheckedAt` is older than ~30-60 minutes (or missing), fire `BML_GITHUB_CHECK` with `force: false` (or `true` if we prefer freshness over etag savings - decide in implementation).
- Update ☁ badge from resulting meta / storage listener.
- Throttle so rapid open/close does not spam GitHub.

Optional same throttle for extension update check (already runs on startup + daily alarm).

Acceptance: opening the sidebar after a remote library change (and past CDN lag) lights the ☁ badge without waiting for the daily alarm or a Settings visit.

### 3. Toast when a library update is available

Mirror the extension-update toast pattern in `content.js`:

- When `bml_github_sync.updateAvailable` becomes true (storage listener and/or after open-check), show a short toast once per page/session (flag like `libUpdateToastShown`).
- Copy example: `Bookmarklet library update available - click ☁ to apply`.
- Do not auto-open the confirm dialog.

Acceptance: user notices a library update without hunting for the cloud button style change.

### 4. Explicit reload after successful apply

In sidebar `updateFromGithub` success path (and Options apply success if needed):

- After `applied: true`, explicitly `bmlLoadData` (or read storage) into the in-memory `data` and call `renderGroups()` / equivalent Options refresh.
- Keep the existing `storage.onChanged` path as backup.

Acceptance: applied library items appear in the sidebar immediately; page refresh not required for UI sync.

---

## Suggested implementation order

1. Cache-bust on force fetch (`github-sync.js`) - smallest, fixes the “just pushed” miss.
2. Explicit reload after apply (`content.js`, maybe `options.js`).
3. Sidebar-open throttled check + library update toast (`content.js` + thin background support if needed).
4. Manual test matrix below; bump **extension** `manifest.json` version only if shipping these code changes as a release zip (JSON-only library edits do not need a manifest bump).

---

## Manual test plan

- [ ] Force Check right after editing/pushing `bookmarklets.json` on `main` → update available (retry within a minute if CDN still lagging).
- [ ] ☁ Update with local groups present → confirm dialog → apply → list shows new/changed items without reloading CourseLink.
- [ ] Cancel confirm → library unchanged; badge can remain “update available”.
- [ ] Already-current library → “Already up to date”; no destructive apply.
- [ ] Open sidebar on a stale tab after remote change → throttled check eventually badges ☁ and toasts once.
- [ ] Extension update path unchanged: gear highlight + toast still work for a newer GitHub Release.
- [ ] Offline / 404 → error toast; meta `lastError` set; no crash.

---

## Shipped decisions (1.3.4)

- Force Check/Update appends `?t=<timestamp>` to the raw URL; daily alarm stays etag-friendly (`force: false`).
- Sidebar open runs a throttled check (~45 min) with `force: false`.
- Library update toast once per page/session when `updateAvailable` and the sidebar is open.
- After apply, sidebar explicitly reloads `bml_data` + re-renders (storage listener remains as backup).

## Notes

- Shipping **only** `bookmarklets.json` does not require a manifest bump - users get it via ☁ / Settings Update once `main` has the file.
- These UX improvements shipped with extension **1.3.4**; older builds still work for library apply but without cache-bust / open-check / toast.

