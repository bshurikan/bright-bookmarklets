<p align="center">
  <img src="icons/Bright%20Bookmarklets.png" alt="Bright Bookmarklets" width="220">
</p>

# Bright Bookmarklets

**Version:** 1.2.0 (MV3)  
**Status:** Working Aurora-styled sidebar extension for Brightspace utility bookmarklets.

A Chrome/Edge Manifest V3 extension that runs curated JS bookmarklets from a page sidebar: multi-hop navigation handoffs, hotkeys 1–9, URL-root gating, and JSON import/export (including a linked-file refresh path).

Built for course-ops workflows (copy components, roll over, Turnitin re-enable, mapping, and more) without naming a specific LMS in the product brand.

---

## What we built

| Capability | What it does |
|---|---|
| **Sidebar runner** | Right-edge panel on allowed URL roots — groups, search, run, edit, notes |
| **Multi-hop scripts** | Background re-inject after navigate / click / wait (`__bmlNavigate`, stash, Save handoffs) |
| **Opener + poll scripts** | Copy Components / Turnitin flows that drive a child window |
| **Hotkeys 1–9** | Speed-dial slots (`Ctrl/Cmd+Shift+1–4` suggested) |
| **URL roots** | Extension only injects / runs on host patterns you allow |
| **JSON sync** | Import / Export / Refresh from a linked `bookmarklets.json` |
| **Themes** | Aurora (default), Oceanic, Midnight, Light — shared across sidebar, popup, options |
| **Prefs bridge** | Durable prefs for Map Course / Import Shared Modules via `chrome.storage` |

---

## Quick start

1. Chrome → `chrome://extensions` → **Developer mode**
2. **Load unpacked** → select this repo folder
3. Open **Settings** from the toolbar popup
4. Add your Brightspace host under **URL Roots** (e.g. `courselink.uoguelph.ca`)
5. Open a matching course page → use the right-edge tab to open the sidebar
6. Run a bookmarklet, or pin hotkeys 1–9 under **Settings → Bookmarklets**

Optional: use **Import** / **Refresh** to pull an external `bookmarklets.json` (File System Access / file bridge).

---

## Architecture

```
Toolbar popup / Options / Sidebar
        │
        ▼
chrome.storage (bml_data, roots, hotkeys, theme)
        │
        ├──► content.js     sidebar UI + root gate + theme
        └──► background.js  EXECUTE_SCRIPT + multi-hop handoffs
                    │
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
  manifest.json          # MV3 extension manifest (v1.2.0)
  background.js          # scripting + hop orchestration
  content.js             # sidebar (shadow DOM) + root matching
  themes.js              # Aurora / Oceanic / Midnight / Light
  storage.js             # chrome.storage helpers
  bookmarklets.json      # shipped bookmarklet library
  options.html / .js     # settings UI
  popup.html / .js       # toolbar popup
  welcome.html / .js     # first-install tip
  file-bridge.*          # File System Access helper window
  file-link.js           # linked JSON refresh
  icons/                 # logo + 16/32/48/128 toolbar icons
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

---

## Options / GUI surfaces

| Surface | Purpose |
|---|---|
| **Toolbar popup** | Root status, counts, shortcuts, open Settings |
| **Settings → Roots** | Allowed host patterns + URL groups |
| **Settings → Bookmarklets** | Groups, items, notes, hotkey slots, import/export |
| **Settings → Theme** | Aurora (default) and alternates |
| **Sidebar** | Day-to-day run / search / quick edit |

---

## Themes

Default **Aurora** — deep navy, teal accent, ice→violet gradients (aligned with the CourseProduction runner / Aurore-inspired look).

Also available: **Oceanic**, **Midnight**, **Light**.

---

## Privacy / collaboration

- Public repo: avoid committing secrets, course PII, or private credentials
- Bookmarklet JSON may contain institution-specific OUs / URLs — treat as ops config
- Prefer PRs for new scripts; keep large archives and local dumps out of git (see `.gitignore`)

---

## Still later / known follow-ups

- Chain bookmarklets (`onSuccess` → next item id)
- Unattended / parallel runs (favor multi-hop over opener-poll)
- Optional “Update bookmarklets from GitHub” fetch into storage
- SVG icon set for item types (beyond emoji tiles)
- Migrate remaining opener-poll scripts onto background handoffs

---

## Related

| Path | Role |
|---|---|
| `icons/Bright Bookmarklets.png` | Brand / README logo |
| `icons/icon{16,32,48,128}.png` | Extension toolbar icons |
| `bookmarklets.json` | Canonical shipped library |
| `.cursor/rules/bookmarklet-navigation.mdc` | Multi-hop race rules |
