<p align="center">
  <img src="icons/Bright%20Bookmarklets.png" alt="Bright Bookmarklets" width="220">
</p>

# Bright Bookmarklets

**Version:** 1.3.21 (MV3)  
**Status:** Working Aurora-styled sidebar extension for Brightspace utility bookmarklets.

A Chrome/Edge Manifest V3 extension that runs curated JS bookmarklets from a page sidebar: multi-hop navigation handoffs, hotkeys 1-9, URL-root gating, and JSON import/export (linked-file refresh + GitHub library sync).

Built for course-ops workflows (copy components, roll over, Turnitin re-enable, mapping, and more) without naming a specific LMS in the product brand.

---

## What we built

| Capability | What it does |
|---|---|
| **Sidebar runner** | Right-edge panel on allowed URL roots - groups, search, run, edit, notes |
| **Multi-hop scripts** | Background re-inject after navigate / click / wait (`__bmlNavigate`, stash, Save handoffs) |
| **Opener + poll scripts** | Copy Components / Turnitin flows that drive a child window |
| **Hotkeys 1-9** | Speed-dial slots (`Ctrl/Cmd+Shift+1-4` suggested) |
| **URL roots** | Extension only injects / runs on host patterns you allow. Library URL groups apply to every user on update |
| **JSON sync** | Import / Export / Refresh from a linked `bookmarklets.json` |
| **GitHub library** | One-click pull of `bookmarklets.json` from this repo; daily background check |
| **Themes** | Aurora (default), Oceanic, Midnight, Light - shared across sidebar, popup, options |
| **Prefs bridge** | Durable prefs for Map Course / Import Shared Modules / SharePoint search via `chrome.storage` |
| **CourseLink Navigator** | Live course search, recent and favorites, Codes → OU, and batch open. `Ctrl+Shift+Alt+F` |
| **SharePoint Course Search** | CDD folder search from CourseLink or SharePoint. `Ctrl+Shift+Alt+Z` |

---

## Quick start

1. Chrome → `chrome://extensions` → **Developer mode**
2. **Load unpacked** → select this repo folder
3. Open **Settings** from the toolbar popup
4. Add your Brightspace host under **URL Roots** (e.g. `courselink.uoguelph.ca`). Library updates also add `uoguelphca.sharepoint.com` when it is missing.
5. Open a matching course page → use the right-edge tab to open the sidebar
6. Run a bookmarklet, or pin hotkeys 1-9 under **Settings → Bookmarklets**

Optional sync:
- **Import** / **Refresh** - local `bookmarklets.json` (File System Access / file bridge)
- **Update from GitHub** - Settings or sidebar ☁; pulls [`bookmarklets.json`](https://raw.githubusercontent.com/bshurikan/bright-bookmarklets/main/bookmarklets.json) on `main` (preserves URL-group links). First install also seeds the bundled copy.

---

## Validation

`scripts/validate-bookmarklets.mjs` checks the library the way the extension reads it: root and group shape, unique group/item ids, item types, per-type config fields, script code that parses as JavaScript, `#rrggbb` tile colours, and hotkey slots 1-9 pointing at real items. `tests/` covers each rule with mutations of the shipped file, using Node's built-in test runner (no dependencies).

```sh
node scripts/validate-bookmarklets.mjs bookmarklets.json
node --test tests/*.test.mjs
```

Both run in CI (`.github/workflows/validate-bookmarklets.yml`) on any change to `bookmarklets.json`, the validator, or the tests - so a malformed addition fails the PR before it reaches the library. CI uses `actions/setup-node` to install the latest stable Node on `ubuntu-latest`.

---

## Architecture

```
Toolbar popup / Options / Sidebar
        │
        ▼
chrome.storage (bml_data, roots, hotkeys, theme, github sync meta)
        │
        ├──► content.js     sidebar UI + root gate + theme
        └──► background.js  EXECUTE_SCRIPT + multi-hop handoffs
                    │         + bundled seed + GitHub fetch (alarms)
                    ▼
              page MAIN world (eval bookmarklet code)
                    │
                    ├──► same-tab hops (__bmlNavigate / wait / click)
                    └──► child window (window.open + poll) for some copy flows
```

### Bookmarklet styles

| Style | Examples | Driver |
|---|---|---|
| **Extension multi-hop** | Map Course, Course Roll Over, Ares Removal, Copy Announcement | Service worker re-injects after nav |
| **Opener + interval** | Import Shared Modules, Import Practice Test, Re-Enable Turnitin | Opener polls child `document` |

Navigation races (click-then-wait on unload) are documented in `.cursor/rules/bookmarklet-navigation.mdc`.

---

## Folder layout

```
bright-bookmarklets/
  manifest.json          # MV3 extension manifest (v1.3.21)
  background.js          # scripting + hop orchestration + sync alarms
  content.js             # sidebar (shadow DOM) + root matching
  course-nav.js          # CourseLink Navigator overlay
  course-nav-api.js      # CourseLink LP lookups for the navigator
  shortcut-bridge.js     # Forward navigator / SharePoint shortcuts from iframes
  themes.js              # Aurora / Oceanic / Midnight / Light
  storage.js             # chrome.storage helpers
  bookmarklets.json      # shipped bookmarklet library
  github-sync.js         # fetch / check / apply remote JSON
  options.html / .js     # settings UI
  popup.html / .js       # toolbar popup
  welcome.html / .js     # first-install tip
  file-bridge.*          # File System Access helper window
  file-link.js           # linked JSON refresh
  icons/                 # logo + 16/32/48/128 toolbar icons
  scripts/               # validate-bookmarklets.mjs - library checks
  tests/                 # node:test cases for the validator
  docs/                  # Brightspace LE API bookmarklet reference
  .github/workflows/     # CI: validate bookmarklets.json on change
  .cursor/rules/         # agent nav-race guidance
```

---

## Shipped bookmarklets

Group: **Courselink Utilities** (names reflect local ops; edit freely in Settings).

| Bookmarklet | Role |
|---|---|
| **Remove Widget Styles** | Strip homepage widget chrome for banner / branding widgets |
| **Copy Announcement from cedmunds** | Copy a starter announcement into the destination offering |
| **Import Shared Modules** | Pick shared content modules → Copy Components (no date offset) |
| **Import Practice Test** | Copy the LockDown Browser practice quiz via Copy Components |
| **Course Roll Over** | Search offering → copy components with date offset |
| **Ares Removal** | Remove Ares widget, navbar entry, modules, and folders |
| **Map Course** | Drive the course-request / mapping flow on the CR tool |
| **Re-Enable Turnitin on Instructor Behalf** | Impersonate → Assignments → Re-Enable → refresh / error check |
| **LockDown Browser - Fix It All** | Open the LockDown Browser tool, then press Fix It on every Respondus dashboard error row; reloads and relaunches to recover from the Respondus "Unexpected Error" page |
| **Rubric Fill from HTML** | Pick a source rubric table, then create/open a rubric and fill structure + text |
| **Rubric Points** | Edit Points / Custom Points (and overall %) on a rubric Edit Structure page |
| **Discussion After End** | Modal: pick dated discussion topics and set After end to submission or access restricted (LE API) |
| **Course Search** | SharePoint CDD folder search with normalized course codes, history, and pins |

See also [`docs/brightspace-le-api.md`](docs/brightspace-le-api.md) for the same-session Valence/LE API inventory (quizzes, dropbox, content, grades, …).

---

## Options / GUI surfaces

| Surface | Purpose |
|---|---|
| **Toolbar popup** | Root status, counts, shortcuts, open Settings |
| **Settings → Roots** | Allowed host patterns + URL groups |
| **Settings → Bookmarklets** | Groups, items, notes, hotkey slots, import/export, GitHub update |
| **Settings → Theme** | Aurora (default) and alternates |
| **Sidebar** | Day-to-day run / search / quick edit + ☁ GitHub update |

---

## Themes

Default **Aurora** - deep navy, teal accent, ice→violet gradients (aligned with the CourseProduction runner / Aurore-inspired look).

Also available: **Oceanic**, **Midnight**, **Light**.

---

## Privacy / collaboration

- Public repo: avoid committing secrets, course PII, or private credentials
- Bookmarklet JSON may contain institution-specific OUs / URLs - treat as ops config
- Prefer PRs for new scripts; keep large archives and local dumps out of git (see `.gitignore`)

---

## GitHub library sync

| Action | Where |
|---|---|
| **Update from GitHub** | Settings → Bookmarklets, or sidebar ☁ |
| **Check** | Settings → Bookmarklets (no overwrite) |
| **Daily check** | Background alarm flags `updateAvailable` (does not auto-apply) |
| **First install** | Seeds bundled `bookmarklets.json` into storage |

Remote source: `https://raw.githubusercontent.com/bshurikan/bright-bookmarklets/main/bookmarklets.json`

## Private library

`bookmarklets.private.json` is a local-only library. If that file is in the unpacked extension folder, the sidebar merges its groups after the shared library. GitHub updates replace only `bookmarklets.json`, and the private file is not packed into the release zip. The Gmail Bandcamp tool also needs the local `bandcamp-gmail.js` runner, because Gmail and the extension sandbox both block evaluating bookmarklet text. Reload the extension after editing either private file.

---

## Still later / known follow-ups

- Chain bookmarklets (`onSuccess` → next item id)
- Unattended / parallel runs (favor multi-hop over opener-poll)
- SVG icon set for item types (beyond emoji tiles)
- Migrate remaining opener-poll scripts onto background handoffs

---

## Related

| Path | Role |
|---|---|
| `icons/Bright Bookmarklets.png` | Brand / README logo |
| `icons/icon{16,32,48,128}.png` | Extension toolbar icons |
| `bookmarklets.json` | Canonical shipped library |
| `docs/brightspace-le-api.md` | Session LE API inventory for future API bookmarklets |
| `.cursor/rules/bookmarklet-navigation.mdc` | Multi-hop race rules |
