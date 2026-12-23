// content.js - injected into every page

(function () {
  // Post-save landing fix: bookmarklets stash course home before Save and Close.
  // Brightspace often returns to Manage Homepages (/list). Use sessionStorage +
  // chrome.storage.local (via postMessage) + pathname polling for SPA navigations.
  const BML_FINISH_KEY = 'bml_finish_home';

  function pathIsHome(path) {
    return /\/d2l\/home\/\d+/.test(path || '');
  }
  function pathIsList(path) {
    return /\/homepages\/\d+\/list/.test(path || '');
  }

  function clearFinishHome() {
    try { sessionStorage.removeItem(BML_FINISH_KEY); } catch (_) {}
    try { chrome.storage.local.remove(BML_FINISH_KEY); } catch (_) {}
  }

  function bmlMaybeFinishHome(homeFromStorage) {
    try {
      const home = homeFromStorage || sessionStorage.getItem(BML_FINISH_KEY);
      if (!home) return false;
      const path = location.pathname || '';
      if (pathIsHome(path)) {
        clearFinishHome();
        return true;
      }
      if (pathIsList(path)) {
        clearFinishHome();
        location.replace(home);
        return true;
      }
    } catch (_) {}
    return false;
  }

  const BML_MAP_PREFS_KEY = 'bml_map_course_prefs';
  const BML_ISM_PREFS_KEY = 'bml_import_shared_modules_prefs';
  const BML_SP_SEARCH_KEY = 'bml_sharepoint_course_search';

  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    const data = e.data;
    if (!data || typeof data !== 'object') return;

    if (data.type === 'BML_FINISH_HOME' && data.url) {
      try { sessionStorage.setItem(BML_FINISH_KEY, data.url); } catch (_) {}
      chrome.storage.local.set({ [BML_FINISH_KEY]: data.url });
      return;
    }

    // Map Course prefs: durable copy in extension storage (survives site cache clears)
    if (data.type === 'BML_MAP_COURSE_PREFS_SAVE' && data.prefs && typeof data.prefs === 'object') {
      chrome.storage.local.set({ [BML_MAP_PREFS_KEY]: data.prefs });
      try { localStorage.setItem(BML_MAP_PREFS_KEY, JSON.stringify(data.prefs)); } catch (_) {}
      return;
    }
    if (data.type === 'BML_MAP_COURSE_PREFS_LOAD' && data.requestId) {
      chrome.storage.local.get(BML_MAP_PREFS_KEY, (r) => {
        window.postMessage({
          type: 'BML_MAP_COURSE_PREFS_LOADED',
          requestId: data.requestId,
          prefs: r[BML_MAP_PREFS_KEY] || null
        }, '*');
      });
      return;
    }

    // Import Shared Modules: remember checked modules across runs / cache clears
    if (data.type === 'BML_ISM_PREFS_SAVE' && data.prefs && typeof data.prefs === 'object') {
      chrome.storage.local.set({ [BML_ISM_PREFS_KEY]: data.prefs });
      try { localStorage.setItem(BML_ISM_PREFS_KEY, JSON.stringify(data.prefs)); } catch (_) {}
      return;
    }
    if (data.type === 'BML_ISM_PREFS_LOAD' && data.requestId) {
      chrome.storage.local.get(BML_ISM_PREFS_KEY, (r) => {
        window.postMessage({
          type: 'BML_ISM_PREFS_LOADED',
          requestId: data.requestId,
          prefs: r[BML_ISM_PREFS_KEY] || null
        }, '*');
      });
      return;
    }

    if (data.type === 'BML_SP_SEARCH_SAVE' && data.prefs && typeof data.prefs === 'object') {
      chrome.storage.local.set({ [BML_SP_SEARCH_KEY]: data.prefs });
      try { localStorage.setItem(BML_SP_SEARCH_KEY, JSON.stringify(data.prefs)); } catch (_) {}
      return;
    }
    if (data.type === 'BML_SP_SEARCH_LOAD' && data.requestId) {
      chrome.storage.local.get(BML_SP_SEARCH_KEY, (r) => {
        window.postMessage({
          type: 'BML_SP_SEARCH_LOADED',
          requestId: data.requestId,
          prefs: r[BML_SP_SEARCH_KEY] || null
        }, '*');
      });
    }
  });

  // Rehydrate site localStorage from extension copy after cache clears
  chrome.storage.local.get([BML_MAP_PREFS_KEY, BML_ISM_PREFS_KEY, BML_SP_SEARCH_KEY], (r) => {
    const mapPrefs = r[BML_MAP_PREFS_KEY];
    if (mapPrefs && typeof mapPrefs === 'object') {
      try { localStorage.setItem(BML_MAP_PREFS_KEY, JSON.stringify(mapPrefs)); } catch (_) {}
    }
    const ismPrefs = r[BML_ISM_PREFS_KEY];
    if (ismPrefs && typeof ismPrefs === 'object') {
      try { localStorage.setItem(BML_ISM_PREFS_KEY, JSON.stringify(ismPrefs)); } catch (_) {}
    }
    const spPrefs = r[BML_SP_SEARCH_KEY];
    if (spPrefs && typeof spPrefs === 'object') {
      try { localStorage.setItem(BML_SP_SEARCH_KEY, JSON.stringify(spPrefs)); } catch (_) {}
    }
  });

  bmlMaybeFinishHome();
  chrome.storage.local.get(BML_FINISH_KEY, r => {
    if (r[BML_FINISH_KEY]) bmlMaybeFinishHome(r[BML_FINISH_KEY]);
  });

  let bmlLastPath = location.pathname;
  window.addEventListener('popstate', () => {
    if (location.pathname !== bmlLastPath) {
      bmlLastPath = location.pathname;
      bmlMaybeFinishHome();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) bmlMaybeFinishHome();
  });

  if (document.getElementById('bml-root')) return; // already injected

  /* ─── Constants ─────────────────────────────────────────────────── */
  const STORAGE_KEY = 'bml_data';

  const TYPE_META = {
    path:       { label: 'Path navigation',   icon: '🔗', color: '#2a5a2a' },
    query:      { label: 'Query injector',    icon: '🔍', color: '#1a2a5a' },
    script:     { label: 'JS snippet',        icon: '⚡', color: '#3a1a5a' },
    replace:    { label: 'URL find & replace', icon: '🔄', color: '#5a4a1a' },
    switchroot: { label: 'Switch root',       icon: '🌍', color: '#1a3a3a' },
  };

  const EMOJIS = [
    '🔗','🔍','⚡','🔄','🚀','🛠','📋','📌','🏷','🔧','🌐','📂',
    '📁','🗂','🗃','🧩','🎯','💡','⚙️','🖥️','📡','🔑','🔐','🔒',
    '🔓','🛡️','🧪','📊','🎛','📝','📄','🔔','💾','🧭','🗺️','🏠',
    '🔁','🌀','🧹','🗑️','📧','💬','🔢','📅','🗓️','📥','📤','📦',
    '📚','🎓','👥','👤','✅','❌','⚠️','✏️','🎥','🎙️','⭐','🔥',
  ];

  const BG_COLORS = [
    '#1a2a1a','#1a1a2a','#2a1a2a','#2a2a1a','#2a1a1a','#1a2a2a',
    '#251a30','#301a1a','#1a2530','#1a301a',
  ];

  const DEFAULT_DATA = { groups: [] };

  /* ─── State ──────────────────────────────────────────────────────── */
  let data = { groups: [] };
  let hotkeys = {}; // { "1": itemId, ... }
  let sidebarOpen = false;
  let currentTheme = BML_DEFAULT_THEME;
  let currentPerf = typeof BML_DEFAULT_PERF !== 'undefined' ? BML_DEFAULT_PERF : 'balanced';
  let accentOverrides = {}; // { [themeId]: '#rrggbb' }
  let modalMode = null; // { type: 'group'|'item', groupId?, itemId? }
  let dragState = null;

  /* ─── Storage ────────────────────────────────────────────────────── */
  function loadData() {
    return new Promise(res => {
      const finish = () => {
        bmlLoadLibrary(stored => {
          data = stored || DEFAULT_DATA;
          bmlLoadHotkeys(map => {
            hotkeys = map || {};
            res();
          });
        });
      };
      try {
        chrome.runtime.sendMessage({ type: 'BML_ENSURE_PRIVATE_LIBRARY' }, () => {
          void chrome.runtime.lastError;
          finish();
        });
      } catch (_) {
        finish();
      }
    });
  }

  function saveData() {
    bmlSaveLibrary(data, err => {
      if (err) showToast('Save failed: ' + err.message, 'error');
    });
  }

  /* ─── DOM helpers ────────────────────────────────────────────────── */
  function el(tag, attrs = {}, ...children) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const c of children) {
      if (c == null) continue;
      e.append(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return e;
  }

  function uid() {
    return Math.random().toString(36).slice(2, 9);
  }

  /* ─── Build sidebar DOM ──────────────────────────────────────────── */
  /* ─── Inlined sidebar styles (avoids shadow-root link timing issues) ── */
  const SIDEBAR_CSS = `
*{box-sizing:border-box;font-family:"Segoe UI Variable","Segoe UI",system-ui,sans-serif}
:host{all:initial;color:#e8eef8;-webkit-text-fill-color:currentColor;font-family:"Segoe UI Variable","Segoe UI",system-ui,sans-serif;font-size:13px;font-weight:400;font-style:normal;line-height:1.35;letter-spacing:normal;text-transform:none;text-shadow:none;font-variant:normal}
#bml-sidebar{position:fixed;top:0;right:0;width:0;height:100vh;z-index:2147483647;display:flex;flex-direction:row;pointer-events:none}
#bml-tab{position:fixed;top:50%;right:0;transform:translate3d(0,-50%,0);width:22px;height:72px;background:var(--tab-bg);border-radius:var(--radius-sm) 0 0 var(--radius-sm);cursor:pointer;pointer-events:all;z-index:2147483647;display:flex;align-items:center;justify-content:center;box-shadow:var(--tab-glow,-2px 0 12px rgba(0,0,0,.3));transition:transform .24s cubic-bezier(.4,0,.2,1),width .2s,background .2s,box-shadow .2s;will-change:transform;border:1px solid var(--border-strong);border-right:none}
#bml-tab:hover{width:26px;background:var(--hover);box-shadow:var(--tab-glow-hover,var(--tab-glow))}
#bml-tab-arrow{color:var(--accent);font-size:11px;line-height:1;transition:transform .24s cubic-bezier(.4,0,.2,1);user-select:none}
#bml-sidebar.open #bml-tab-arrow{transform:rotate(180deg)}
#bml-sidebar.open #bml-tab{transform:translate3d(-320px,-50%,0)}
#bml-panel{position:fixed;top:0;right:0;transform:translate3d(320px,0,0);width:320px;height:100vh;background:var(--panel-bg,var(--panel));border-left:1px solid var(--border);box-shadow:-8px 0 32px rgba(0,0,0,.5);display:flex;flex-direction:column;pointer-events:all;transition:transform .24s cubic-bezier(.4,0,.2,1);will-change:transform;z-index:2147483646;overflow:hidden;backdrop-filter:none;color:var(--text,#e8eef8);-webkit-text-fill-color:currentColor;font-family:"Segoe UI Variable","Segoe UI",system-ui,sans-serif;font-size:13px;font-weight:400;line-height:1.35;letter-spacing:normal;text-transform:none;text-shadow:none}
#bml-sidebar.open #bml-panel{transform:translate3d(0,0,0)}
#bml-panel>.bml-sky{position:absolute;inset:0;z-index:0;pointer-events:none;display:none;overflow:hidden;
  -webkit-mask-image:linear-gradient(to bottom,#000 0%,#000 18%,rgba(0,0,0,.55) 42%,rgba(0,0,0,.18) 68%,transparent 92%);
  mask-image:linear-gradient(to bottom,#000 0%,#000 18%,rgba(0,0,0,.55) 42%,rgba(0,0,0,.18) 68%,transparent 92%)}
#bml-panel>.bml-sky.is-on{display:block}
#bml-aurora-band{position:absolute;top:0;left:0;right:0;height:168px;z-index:0;pointer-events:none;overflow:hidden;display:none}
#bml-aurora-band.is-on{display:block}
#bml-aurora-band>.bml-sky{position:absolute;inset:0;display:none;overflow:hidden}
#bml-aurora-band>.bml-sky.is-on{display:block}
#bml-aurora-band::after{content:"";position:absolute;inset:auto 0 0 0;height:58%;background:linear-gradient(to top,var(--panel-bg,#0b1424),transparent);pointer-events:none;z-index:1}
#bml-panel .bml-sky-canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#bml-header,#bml-search-wrap,#bml-groups,#bml-footer,#bml-toast{position:relative;z-index:1}
#bml-header{padding:16px 16px 12px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;gap:8px;flex-shrink:0;background:transparent;position:relative;z-index:5}
#bml-theme-menu{position:absolute;top:52px;right:16px;min-width:168px;background:var(--panel);border:1px solid var(--border);border-radius:var(--radius-card);box-shadow:var(--shadow);padding:6px;display:none;flex-direction:column;gap:2px;z-index:20}
#bml-theme-menu.open{display:flex}
.bml-theme-opt{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:6px 8px;border:1px solid transparent;background:transparent;color:var(--heading,var(--text));-webkit-text-fill-color:var(--heading,var(--text));font-family:inherit;font-size:12.5px;font-weight:600;letter-spacing:-.01em;border-radius:var(--radius-item);cursor:pointer;text-align:left;width:100%;transition:background .15s,border-color .15s}
.bml-theme-opt:hover{background:var(--accent-softer,var(--raised));border-color:var(--accent-ring,transparent)}
.bml-theme-opt .bml-theme-check{color:var(--accent-bright,var(--accent));font-size:12px;opacity:0;transition:opacity .15s}
.bml-theme-opt.active .bml-theme-check{opacity:1}
.bml-theme-sep{height:1px;background:var(--border-subtle);margin:5px 4px}
.bml-theme-accent{display:flex;flex-direction:column;gap:6px;padding:6px 8px 4px}
.bml-theme-accent-label{font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--text-muted)}
.bml-theme-accent-row{display:flex;align-items:center;gap:8px}
.bml-theme-accent-row input[type=color]{width:28px;height:28px;padding:0;border:1px solid var(--border);border-radius:8px;background:var(--input);cursor:pointer}
.bml-theme-accent-reset{flex:1;padding:5px 8px;border:1px solid var(--border);border-radius:var(--radius-ctl);background:var(--raised);color:var(--text-muted);font:600 11px/1.2 inherit;cursor:pointer}
.bml-theme-accent-reset:hover{background:var(--hover);color:var(--text);border-color:var(--border-strong)}
.bml-theme-accent-reset:disabled{opacity:.45;cursor:default}
#bml-logo{width:28px;height:28px;border-radius:0;object-fit:contain;display:block;flex-shrink:0;box-shadow:var(--logo-glow,none)}
#bml-title{font-size:14px;font-weight:700;letter-spacing:-.02em;flex:1;min-width:0;line-height:1.2;color:var(--title-color,var(--heading,#eef2f8));-webkit-text-fill-color:var(--title-fill,var(--title-color,var(--heading,#eef2f8)));background-color:transparent;background-image:var(--title-bg,none);background-repeat:no-repeat;-webkit-background-clip:var(--title-clip,border-box);background-clip:var(--title-clip,border-box);text-shadow:none;filter:none;-webkit-text-stroke:0 transparent}
/* CR host breaks Aurora gradient-clip titles - force solid white there only */
:host([data-bml-host="cr"]) #bml-title{color:#ffffff;-webkit-text-fill-color:#ffffff;background:none;background-image:none;-webkit-background-clip:border-box;background-clip:border-box}
#bml-theme-btn,#bml-add-group-btn,#bml-settings-btn,#bml-nav-btn{width:26px;height:26px;background:var(--accent-soft,var(--hover));border:1px solid var(--accent-border,var(--border-strong));border-radius:var(--radius-ctl);color:var(--accent-bright,var(--accent));-webkit-text-fill-color:currentColor;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:16px;line-height:1;transition:background .15s,box-shadow .15s;flex-shrink:0}
#bml-theme-btn:hover,#bml-add-group-btn:hover,#bml-settings-btn:hover,#bml-nav-btn:hover{background:var(--accent-softer,var(--active));box-shadow:var(--accent-glow,none)}
#bml-theme-btn,#bml-settings-btn,#bml-nav-btn{font-size:13px}
#bml-settings-btn.update{color:var(--accent-bright,var(--accent));border-color:var(--accent-border,var(--accent));box-shadow:var(--accent-glow,none)}
#bml-search-wrap{padding:10px 12px 0;flex-shrink:0;display:flex;align-items:center;gap:6px}
#bml-search-field{position:relative;display:block;flex:1;min-width:0}
#bml-collapse-all,#bml-compact-toggle{flex:0 0 auto;width:30px;height:30px;border-radius:var(--radius-pill);border:1px solid var(--border);background:var(--input,#151c30);color:var(--on-sky-desc,var(--text-muted));cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:12px;line-height:1;padding:0;transition:background .15s,color .15s,border-color .15s}
#bml-collapse-all:hover,#bml-compact-toggle:hover,#bml-compact-toggle.active{background:var(--accent-soft,var(--hover));color:var(--accent-bright,var(--accent));border-color:var(--accent-border,var(--accent))}
#bml-search-icon{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:14px;height:14px;margin:0;padding:0;border:0;background:transparent;color:var(--on-sky-desc,var(--text-ghost,#8b97b0));-webkit-text-fill-color:currentColor;pointer-events:none;display:flex;align-items:center;justify-content:center;z-index:1}
#bml-search-icon svg{width:14px;height:14px;display:block;stroke:currentColor;fill:none;flex-shrink:0}
#bml-search{display:block;width:100%;box-sizing:border-box;appearance:none;-webkit-appearance:none;background:var(--input,#151c30);background-image:none;border:1px solid var(--border);border-radius:var(--radius-pill);color:var(--text,#e8eef8);-webkit-text-fill-color:var(--text,#e8eef8);font:12px/1.35 "Segoe UI Variable","Segoe UI",system-ui,sans-serif;padding:8px 12px 8px 34px;margin:0;outline:none;transition:border-color .2s,box-shadow .2s;box-shadow:none}
#bml-search:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-ring,transparent)}
#bml-search::placeholder{color:var(--on-sky-desc,var(--text-ghost));-webkit-text-fill-color:var(--on-sky-desc,var(--text-ghost));opacity:1}
#bml-groups{flex:1;overflow-y:auto;padding:6px 0 8px;scrollbar-width:thin;scrollbar-color:var(--accent) transparent}
#bml-groups::-webkit-scrollbar{width:6px}
#bml-groups::-webkit-scrollbar-thumb{background:var(--accent);border-radius:var(--radius-pill)}
.bml-group{margin-bottom:2px}
.bml-group-header{display:flex;align-items:center;padding:5px 8px;cursor:pointer;gap:5px;user-select:none;transition:background .15s,border-color .15s;border-radius:var(--radius-sm);margin:0 6px;background:var(--accent-softer,var(--raised));border:1px solid var(--accent-border,var(--border-subtle))}
.bml-group-header:hover{background:var(--accent-soft,var(--hover))}
.bml-group-chevron{color:var(--on-sky-desc,var(--text-ghost));font-size:10px;transition:transform .2s;flex-shrink:0}
.bml-group.collapsed .bml-group-chevron{transform:rotate(-90deg)}
.bml-group-emoji{font-size:13px;flex-shrink:0}
.bml-group-name{color:var(--on-sky-title,var(--text-secondary));-webkit-text-fill-color:var(--on-sky-title,var(--text-secondary));font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.8px;flex:0 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bml-group-count{color:var(--accent-bright,var(--accent));font-size:10px;background:var(--accent-soft,var(--input));border:1px solid var(--accent-border,transparent);padding:1px 6px;border-radius:var(--radius-pill);flex-shrink:0}
.bml-group-actions{display:flex;gap:3px;flex-shrink:0;margin-left:auto;justify-content:flex-end;opacity:0;pointer-events:none;transition:opacity .15s}
.bml-group-header:hover .bml-group-actions,.bml-group-header:focus-within .bml-group-actions{opacity:1;pointer-events:auto}
.bml-icon-btn{width:20px;height:20px;background:none;border:none;color:var(--on-sky-desc,var(--text-muted));cursor:pointer;border-radius:var(--radius-ctl);display:flex;align-items:center;justify-content:center;font-size:12px;padding:0;transition:color .15s,background .15s}
.bml-icon-btn:hover{color:var(--accent-bright,var(--accent));background:var(--accent-soft,var(--hover))}
.bml-icon-btn.danger:hover{color:var(--error);background:var(--danger-bg)}
.bml-items{padding:1px 6px 2px;display:flex;flex-direction:column;gap:0}
.bml-group.collapsed .bml-items{display:none}
.bml-item{display:flex;align-items:center;gap:6px;padding:3px 7px;border-radius:var(--radius-item);cursor:pointer;transition:background .15s,box-shadow .15s,border-color .15s;position:relative;border:1px solid transparent}
.bml-item:hover{background:var(--accent-softer,var(--raised));border-color:var(--accent-ring,transparent)}
.bml-item-icon{width:22px;height:22px;border-radius:var(--radius-icon);display:flex;align-items:center;justify-content:center;font-size:12px;flex-shrink:0;border:1px solid var(--border-dim);transition:border-color .15s,box-shadow .15s,background .15s}
.bml-item:hover .bml-item-icon{border-color:var(--accent-border,var(--border));box-shadow:var(--accent-glow,none)}
.bml-item-icon.type-path{background:var(--type-path)}
.bml-item-icon.type-query{background:var(--type-query)}
.bml-item-icon.type-script{background:var(--type-script)}
.bml-item-icon.type-replace{background:var(--type-replace)}
.bml-item-icon.type-switchroot{background:var(--type-switchroot)}
.bml-item-info{flex:1;min-width:0;padding-right:0}
.bml-item:hover .bml-item-info,.bml-item:focus-within .bml-item-info{padding-right:72px}
.bml-item-name{color:var(--heading,#e8eef8);-webkit-text-fill-color:var(--heading,#e8eef8);font-size:12px;font-weight:600;letter-spacing:-.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}
.bml-item-desc{color:var(--on-sky-desc,var(--text-muted));-webkit-text-fill-color:var(--on-sky-desc,var(--text-muted));font-size:10px;letter-spacing:.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:0;line-height:1.2}
#bml-panel.compact .bml-item-desc{display:none}
.bml-hotkey-badge{display:inline-flex;align-items:center;justify-content:center;min-width:16px;height:16px;padding:0 4px;margin-left:6px;border-radius:var(--radius-pill);background:var(--accent);color:var(--on-accent,#fff);font-size:9px;font-weight:700;font-family:ui-monospace,Consolas,monospace;vertical-align:middle;flex-shrink:0}
.bml-item-trail{position:absolute;right:6px;top:50%;transform:translateY(-50%);display:flex;align-items:center;justify-content:flex-end;gap:2px;opacity:0;pointer-events:none;transition:opacity .15s;z-index:2}
.bml-item:hover .bml-item-trail,.bml-item:focus-within .bml-item-trail{opacity:1;pointer-events:auto}
.bml-note-wrap{position:relative;flex-shrink:0;width:22px;height:22px}
.bml-note-btn{width:22px;height:22px;background:none;border:none;border-radius:var(--radius-ctl);cursor:pointer;display:flex;align-items:center;justify-content:center;padding:0;opacity:.55;transition:opacity .15s,background .15s,color .15s;color:var(--text-muted)}
.bml-note-btn:hover{opacity:1;background:var(--accent-soft,var(--hover));color:var(--accent-bright,var(--accent))}
.bml-note-btn.has-notes{opacity:.9;color:var(--accent)}
.bml-note-btn svg{width:14px;height:14px;display:block;pointer-events:none}
#bml-modal.notes-wide{width:min(560px,94vw)}
.bml-notes-view,.bml-textarea.bml-notes-textarea{background:var(--raised);border:1px solid var(--border);border-radius:var(--radius-ctl);color:var(--text);font-family:inherit;font-size:15px;line-height:1.65;padding:14px 16px;white-space:pre-wrap;word-break:break-word;min-height:min(45vh,320px);max-height:65vh;box-sizing:border-box;width:100%}
.bml-notes-view{overflow:auto;cursor:text}
.bml-notes-view:hover{border-color:var(--accent-border,var(--accent))}
.bml-notes-view.is-empty{color:var(--text-ghost);font-style:italic}
.bml-textarea.bml-notes-textarea{resize:vertical;outline:none}
.bml-textarea.bml-notes-textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-ring,transparent)}
.bml-notes-view .bml-note-line{display:block}
.bml-notes-view .bml-note-line+.bml-note-line{margin-top:.55em}
.bml-item-actions{display:flex;gap:2px;flex-shrink:0}
.bml-add-item-btn{width:100%;background:none;border:1px dashed var(--border);color:var(--text-ghost);font-size:11px;padding:5px;border-radius:var(--radius-pill);cursor:pointer;margin-top:3px;transition:border-color .15s,color .15s,background .15s;display:flex;align-items:center;justify-content:center;gap:4px}
.bml-add-item-btn:hover{border-color:var(--accent-border,var(--accent));color:var(--accent-bright,var(--accent));background:var(--accent-softer,transparent)}
#bml-stale{display:none;flex-shrink:0;margin:10px 12px 0;padding:10px 12px;border:1px solid var(--accent-border,var(--border));border-radius:var(--radius-card);background:var(--raised,var(--panel));color:var(--text);gap:8px;flex-direction:column;position:relative;z-index:2}
#bml-stale.show{display:flex}
#bml-stale p{margin:0;font-size:12px;line-height:1.4;color:var(--text)}
#bml-stale button{align-self:flex-start;padding:6px 10px;border-radius:8px;border:0;background:var(--btn-primary-bg,var(--accent,#4fd1c5));color:var(--on-accent,#fff);font:700 12px/1.2 inherit;cursor:pointer}
#bml-stale button:hover{filter:brightness(1.06)}
#bml-tab.stale{background:var(--accent,#4fd1c5);box-shadow:0 0 0 2px var(--accent,#4fd1c5)}
#bml-tab.stale #bml-tab-arrow{color:var(--on-accent,#fff)}
#bml-sidebar.stale #bml-search-wrap,#bml-sidebar.stale #bml-groups,#bml-sidebar.stale #bml-footer,#bml-sidebar.stale #bml-toast{opacity:.45;pointer-events:none}
#bml-toast{display:none;flex-shrink:0;margin:6px 10px 6px;background:var(--panel);border:1px solid var(--border);color:var(--text);font-size:12px;padding:9px 12px;border-radius:var(--radius-card);box-shadow:var(--shadow);gap:8px;align-items:flex-start}
#bml-toast.show{display:flex}
#bml-toast.sticky{pointer-events:auto}
#bml-toast .bml-toast-msg{flex:1;min-width:0;line-height:1.35;white-space:pre-line}
#bml-toast .bml-toast-msg-stack{display:flex;flex-direction:column;gap:4px;white-space:normal}
#bml-toast .bml-toast-cloud{display:inline-block;font-size:14px;line-height:1;margin:0 .32em;vertical-align:-0.08em}
#bml-toast .bml-toast-close{flex:0 0 auto;margin:-2px -4px 0 0;padding:0 4px;border:none;background:transparent;color:inherit;opacity:.55;cursor:pointer;font:700 16px/1 Segoe UI,system-ui,sans-serif}
#bml-toast .bml-toast-close:hover{opacity:1}
#bml-toast.success{border-color:var(--accent-border,var(--success-bg));color:var(--success-text)}
#bml-toast.error{border-color:var(--danger-border);color:var(--error-text)}
#bml-footer{position:relative;flex-shrink:0;padding:10px 12px;border-top:1px solid var(--border-subtle);background:var(--footer-bg,var(--panel));display:flex;gap:6px;align-items:stretch;backdrop-filter:none}
#bml-footer button{flex:1;padding:8px;border-radius:var(--radius-pill);border:1px solid var(--border);background:var(--footer-btn-bg,var(--raised));color:var(--text-muted);font-size:11px;font-weight:600;cursor:pointer;transition:background .15s,color .15s,border-color .15s,box-shadow .15s}
#bml-footer button:hover{background:var(--accent-soft,var(--hover));color:var(--accent-bright,var(--accent));border-color:var(--accent-border,var(--accent));box-shadow:var(--accent-glow,none)}
#bml-footer button#bml-refresh,#bml-footer button#bml-github{flex:0 0 auto;min-width:38px;padding:7px 8px;font-size:14px;line-height:1}
#bml-footer button#bml-refresh:disabled,#bml-footer button#bml-github:disabled{opacity:.45;cursor:default}
#bml-footer button#bml-github.update{color:var(--accent-bright,var(--accent));border-color:var(--accent-border,var(--accent));box-shadow:var(--accent-glow,none)}
#bml-modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:2147483647;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:24px;opacity:0;pointer-events:none;transition:opacity .2s;backdrop-filter:var(--bml-modal-filter,none)}
#bml-modal-overlay.open{opacity:1;pointer-events:all}
#bml-modal{background:var(--modal-bg,var(--panel));border:1px solid var(--border);border-radius:var(--radius);width:380px;max-height:85vh;overflow-y:auto;box-shadow:var(--shadow);transform:translateX(min(0px,calc((100vw - 380px) / 2 - var(--bml-sidebar-offset,0px) - 36px))) translateY(10px) scale(.97);transition:transform .25s cubic-bezier(.4,0,.2,1)}
#bml-modal-overlay.open #bml-modal{transform:translateX(min(0px,calc((100vw - 380px) / 2 - var(--bml-sidebar-offset,0px) - 36px))) translateY(0) scale(1)}
.bml-modal-header{padding:18px 20px 14px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between}
.bml-modal-title{color:var(--heading);font-size:15px;font-weight:600}
.bml-modal-close{width:28px;height:28px;background:var(--raised);border:1px solid var(--border);border-radius:var(--radius-ctl);color:var(--text-muted);cursor:pointer;font-size:16px;display:flex;align-items:center;justify-content:center;transition:color .15s,background .15s,border-color .15s}
.bml-modal-close:hover{color:var(--accent-bright,var(--accent));background:var(--accent-soft,var(--hover));border-color:var(--accent-border,var(--accent))}
.bml-modal-body{padding:18px 20px;display:flex;flex-direction:column;gap:14px}
.bml-field{display:flex;flex-direction:column;gap:5px}
.bml-label{color:var(--text-label);font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.6px}
.bml-input,.bml-select,.bml-textarea{background:var(--raised);border:1px solid var(--border);border-radius:var(--radius-ctl);color:var(--text);font-size:13px;padding:8px 10px;outline:none;transition:border-color .2s,box-shadow .2s;width:100%;font-family:inherit}
.bml-input:focus,.bml-select:focus,.bml-textarea:focus{border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-ring,transparent)}
.bml-textarea{resize:vertical;min-height:80px;font-family:ui-monospace,Consolas,monospace;font-size:12px;border-radius:var(--radius-sm)}
.bml-select option{background:var(--raised)}
.bml-type-fields{display:flex;flex-direction:column;gap:14px}
.bml-emoji-grid{display:flex;flex-wrap:wrap;gap:5px;padding:8px;background:var(--raised);border:1px solid var(--border);border-radius:7px;max-height:120px;overflow-y:auto}
.bml-emoji-opt{width:30px;height:30px;border-radius:5px;border:1px solid transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:16px;transition:background .1s}
.bml-emoji-opt:hover{background:var(--active)}
.bml-emoji-opt.active{border-color:var(--accent);background:var(--hover)}
.bml-color-row{display:flex;gap:6px}
.bml-color-swatch{width:24px;height:24px;border-radius:5px;cursor:pointer;border:2px solid transparent;transition:transform .1s,border-color .1s}
.bml-color-swatch:hover{transform:scale(1.15)}
.bml-color-swatch.active{border-color:var(--heading)}
.bml-modal-footer{padding:14px 20px 18px;border-top:1px solid var(--border-subtle);display:flex;gap:8px;justify-content:flex-end}
.bml-btn{padding:8px 18px;border-radius:var(--radius-pill);font-size:13px;font-weight:600;cursor:pointer;transition:background .15s,transform .1s,box-shadow .15s,filter .15s;border:none}
.bml-btn:active{transform:scale(.97)}
.bml-btn-ghost{background:var(--raised);border:1px solid var(--border);color:var(--text-label)}
.bml-btn-ghost:hover{background:var(--accent-soft,var(--hover));color:var(--accent-bright,var(--accent));border-color:var(--accent-border,var(--accent))}
.bml-btn-primary{background:var(--btn-primary-bg,linear-gradient(135deg,var(--gradient-from),var(--gradient-to)));color:var(--on-accent,#fff);box-shadow:var(--btn-primary-glow,none)}
.bml-btn-primary:hover{filter:brightness(1.06);box-shadow:var(--btn-primary-glow-hover,var(--btn-primary-glow,none))}
.bml-item.search-hide{display:none}
.bml-group.search-empty{display:none}
.bml-group.collapsed.search-open .bml-items{display:flex}
.bml-group.collapsed.search-open .bml-group-chevron{transform:none}
#bml-confirm-overlay{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2147483647;display:flex;align-items:center;justify-content:center;box-sizing:border-box;opacity:0;pointer-events:none;transition:opacity .2s;backdrop-filter:var(--bml-modal-filter,none);padding:24px}
#bml-confirm-overlay.open{opacity:1;pointer-events:all}
#bml-confirm-modal{background:var(--modal-bg,var(--panel));border:1px solid var(--border);border-radius:var(--radius);width:min(400px,100%);box-shadow:var(--shadow);transform:translateX(min(0px,calc((100vw - 400px) / 2 - var(--bml-sidebar-offset,0px) - 36px))) translateY(10px) scale(.98);transition:transform .25s cubic-bezier(.4,0,.2,1);overflow:hidden}
#bml-confirm-overlay.open #bml-confirm-modal{transform:translateX(min(0px,calc((100vw - 400px) / 2 - var(--bml-sidebar-offset,0px) - 36px))) translateY(0) scale(1)}
.bml-confirm-header{padding:16px 18px 12px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:12px}
.bml-confirm-title{font-size:15px;font-weight:700;letter-spacing:-0.02em;color:var(--title-color,var(--heading,#eef2f8));-webkit-text-fill-color:var(--title-fill,var(--title-color,var(--heading,#eef2f8)));background-color:transparent;background-image:var(--title-bg,none);-webkit-background-clip:var(--title-clip,border-box);background-clip:var(--title-clip,border-box);text-shadow:none;filter:none;-webkit-text-stroke:0 transparent}
:host([data-bml-host="cr"]) .bml-confirm-title{color:#ffffff;-webkit-text-fill-color:#ffffff;background:none;background-image:none;-webkit-background-clip:border-box;background-clip:border-box}
.bml-confirm-body{padding:16px 18px;color:var(--text-2,var(--text));font-size:13px;line-height:1.55}
.bml-confirm-body p+p{margin-top:10px}
.bml-confirm-note{color:var(--on-sky-desc,var(--text-muted));font-size:12px}
.bml-confirm-footer{padding:12px 18px 16px;border-top:1px solid var(--border-subtle);display:flex;gap:8px;justify-content:flex-end}
`;

  function buildSidebar() {
    const root = el('div', { id: 'bml-root' });
    const hostKey = hostStyleKey();
    if (hostKey) root.setAttribute('data-bml-host', hostKey);
    root.attachShadow({ mode: 'open' });

    // Inline styles directly - avoids shadow-root link timing/CSP issues
    const style = document.createElement('style');
    style.textContent = SIDEBAR_CSS;
    root.shadowRoot.appendChild(style);

    const sidebar = el('div', { id: 'bml-sidebar' });

    // Tab handle
    const tab = el('div', { id: 'bml-tab', onclick: toggleSidebar });
    const arrow = el('div', { id: 'bml-tab-arrow' }, '◀');
    tab.appendChild(arrow);

    // Panel
    const panel = el('div', { id: 'bml-panel' });
    // Dedicated top band for animated aurora (stars live on the full-panel sky)
    const auroraBand = el('div', { id: 'bml-aurora-band', 'aria-hidden': 'true' });
    panel.appendChild(auroraBand);

    // Header
    const header = el('div', { id: 'bml-header' });
    const logo = el('img', {
      id: 'bml-logo',
      src: chrome.runtime.getURL('icons/icon48.png'),
      width: 28,
      height: 28,
      alt: ''
    });
    const title = el('div', { id: 'bml-title' }, 'Bright Bookmarklets');
    const themeMenu = el('div', { id: 'bml-theme-menu' });
    // Clicks inside the menu never bubble to the panel, so it stays open while cycling themes
    themeMenu.addEventListener('click', (e) => e.stopPropagation());
    const currentAccentHex = () => {
      const def = typeof bmlDefaultAccent === 'function' ? bmlDefaultAccent(currentTheme) : '#4fd1c5';
      const custom = typeof bmlNormalizeHex === 'function' ? bmlNormalizeHex(accentOverrides[currentTheme]) : null;
      return custom || def;
    };
    const isAccentCustom = () => {
      if (typeof bmlDefaultAccent !== 'function') return false;
      const custom = typeof bmlNormalizeHex === 'function' ? bmlNormalizeHex(accentOverrides[currentTheme]) : null;
      return !!(custom && custom !== bmlDefaultAccent(currentTheme));
    };
    const renderThemeMenu = () => {
      themeMenu.innerHTML = '';
      for (const [id, t] of Object.entries(BML_THEMES)) {
        const opt = el('button', {
          type: 'button',
          class: 'bml-theme-opt' + (id === currentTheme ? ' active' : ''),
          onclick: (e) => {
            e.stopPropagation();
            currentTheme = id;
            applyThemeToSidebar();
            try { chrome.storage.sync.set({ [BML_THEME_KEY]: id, [BML_UI_REV_KEY]: BML_UI_REV }); } catch (_) {}
            renderThemeMenu();
          }
        }, el('span', {}, t.name), el('span', { class: 'bml-theme-check' }, '✓'));
        themeMenu.appendChild(opt);
      }

      themeMenu.appendChild(el('div', { class: 'bml-theme-sep' }));
      const accentBox = el('div', { class: 'bml-theme-accent' });
      accentBox.appendChild(el('div', { class: 'bml-theme-accent-label' }, 'Accent color'));
      const accentRow = el('div', { class: 'bml-theme-accent-row' });
      const colorInp = el('input', {
        type: 'color',
        title: 'Accent for ' + ((BML_THEMES[currentTheme] && BML_THEMES[currentTheme].name) || currentTheme),
        value: currentAccentHex(),
        oninput: (e) => {
          e.stopPropagation();
          const hex = typeof bmlNormalizeHex === 'function' ? bmlNormalizeHex(colorInp.value) : colorInp.value;
          if (!hex) return;
          if (hex === bmlDefaultAccent(currentTheme)) delete accentOverrides[currentTheme];
          else accentOverrides[currentTheme] = hex;
          applyThemeToSidebar();
          if (typeof bmlSaveAccentOverrides === 'function') bmlSaveAccentOverrides(accentOverrides);
          resetBtn.disabled = !isAccentCustom();
        },
        onclick: (e) => e.stopPropagation()
      });
      const resetBtn = el('button', {
        type: 'button',
        class: 'bml-theme-accent-reset',
        title: 'Reset to this theme\'s default accent',
        onclick: (e) => {
          e.stopPropagation();
          delete accentOverrides[currentTheme];
          colorInp.value = bmlDefaultAccent(currentTheme);
          applyThemeToSidebar();
          if (typeof bmlSaveAccentOverrides === 'function') bmlSaveAccentOverrides(accentOverrides);
          resetBtn.disabled = true;
        }
      }, 'Default');
      resetBtn.disabled = !isAccentCustom();
      accentRow.append(colorInp, resetBtn);
      accentBox.appendChild(accentRow);
      themeMenu.appendChild(accentBox);
    };
    const themeBtn = el('button', {
      id: 'bml-theme-btn',
      title: 'Switch theme',
      onclick: (e) => {
        e.stopPropagation();
        renderThemeMenu();
        themeMenu.classList.toggle('open');
      }
    }, '🌙');
    panel.addEventListener('click', () => themeMenu.classList.remove('open'));

    const navBtn = el('button', {
      id: 'bml-nav-btn',
      title: 'CourseLink Navigator (Ctrl+Shift+Alt+F)',
      onclick: (e) => {
        e.stopPropagation();
        document.dispatchEvent(new CustomEvent('bml-open-course-nav'));
      }
    }, '🧭');
    const settingsBtn = el('button', {
      id: 'bml-settings-btn',
      title: 'Settings',
      onclick: (e) => {
        e.stopPropagation();
        chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS_PAGE' });
      }
    }, '⚙');
    const addGroupBtn = el('button', {
      id: 'bml-add-group-btn',
      title: 'Add group',
      onclick: () => openGroupModal(null)
    }, '+');
    header.append(logo, title, themeBtn, navBtn, settingsBtn, addGroupBtn, themeMenu);

    const stale = el('div', { id: 'bml-stale' });
    const staleMsg = el('p', {}, 'Sidebar is out of date. Refresh this page to load the current extension.');
    const staleRefresh = el('button', {
      id: 'bml-stale-refresh',
      type: 'button',
      onclick: (e) => {
        e.preventDefault();
        e.stopPropagation();
        location.reload();
      }
    }, 'Refresh page');
    stale.append(staleMsg, staleRefresh);

    // Search (inline SVG icon - CR host CSP can block data: background-image icons)
    const searchWrap = el('div', { id: 'bml-search-wrap' });
    const searchField = el('div', { id: 'bml-search-field' });
    const searchIcon = el('span', { id: 'bml-search-icon', 'aria-hidden': 'true' });
    searchIcon.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" focusable="false"><circle cx="11" cy="11" r="8" stroke-width="2"/><path d="m21 21-4.35-4.35" stroke-width="2" stroke-linecap="round"/></svg>';
    const search = el('input', {
      id: 'bml-search',
      type: 'text',
      placeholder: 'Search bookmarklets...',
      oninput: onSearch,
    });
    searchField.append(searchIcon, search);
    const collapseAllBtn = el('button', {
      id: 'bml-collapse-all',
      type: 'button',
      title: 'Collapse / expand all groups',
      onclick: toggleAllGroups
    }, '⊟');
    const compactBtn = el('button', {
      id: 'bml-compact-toggle',
      type: 'button',
      title: 'Toggle compact mode (hide/show descriptions)',
      onclick: toggleCompactMode
    }, '≡');
    searchWrap.append(searchField, collapseAllBtn, compactBtn);

    // Groups list
    const groups = el('div', { id: 'bml-groups' });

    // Footer
    const footer = el('div', { id: 'bml-footer' });
    const exportBtn = el('button', { onclick: exportData }, '⬆ Export');
    const importBtn = el('button', { onclick: importData }, '⬇ Import');
    const refreshBtn = el('button', {
      id: 'bml-refresh',
      title: 'Refresh - link bookmarklets.json on first use, then re-read it',
      onclick: refreshData
    }, '↻');
    const githubBtn = el('button', {
      id: 'bml-github',
      title: 'Update bookmarklets from GitHub',
      onclick: updateFromGithub
    }, '☁');
    footer.append(exportBtn, importBtn, refreshBtn, githubBtn);

    // Toast (docked just above footer so it never covers the bottom bookmarklet)
    const toast = el('div', { id: 'bml-toast' });

    panel.append(header, stale, searchWrap, groups, toast, footer);
    sidebar.append(tab, panel);
    root.shadowRoot.append(sidebar);
    initCompactMode();

    // Modal (appended outside sidebar so it covers full page)
    const overlay = buildModal();
    root.shadowRoot.appendChild(overlay);
    root.shadowRoot.appendChild(buildConfirmModal());

    document.documentElement.appendChild(root);
    root.shadowRoot.addEventListener('click', (e) => {
      if (!sidebarIsStale()) return;
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      if (path.some(n => n && n.id === 'bml-stale-refresh')) return;
      if (path.some(n => n && n.id === 'bml-tab')) return;
      e.preventDefault();
      e.stopPropagation();
      showStalePrompt();
    }, true);

    renderGroups();
    updateRefreshButton();
    updateGithubButton();
    updateExtUpdateButton();
  }

  /* ─── Render ─────────────────────────────────────────────────────── */
  function getEl(id) {
    return document.getElementById('bml-root')?.shadowRoot?.getElementById(id);
  }

  /* Check if a bookmarklet group should be visible on the current page */
  function isGroupVisibleHere(group) {
    const linkedIds = group.urlGroupIds;
    // No linking or empty array → show everywhere
    if (!linkedIds || linkedIds.length === 0) return true;
    // Check if any linked URL group has a root matching the current page
    const hostname = window.location.hostname;
    const port = window.location.port;
    const knownGroups = linkedIds
      .map(ugId => cachedUrlGroups.find(g => g.id === ugId))
      .filter(Boolean);
    // A library can name URL groups this install has not received yet.
    // Keep the group visible until those shared URL groups are installed.
    if (!knownGroups.length) return true;
    return knownGroups.some(ug => (ug.roots || []).some(p => matchesRoot(p, hostname, port)));
  }

  let cachedUrlGroups = [];

  function renderGroups() {
    const container = getEl('bml-groups');
    if (!container) return;
    container.innerHTML = '';

    for (const group of data.groups) {
      if (isGroupVisibleHere(group)) {
        container.appendChild(buildGroupEl(group));
      }
    }
  }

  function buildGroupEl(group) {
    const div = el('div', { class: `bml-group${group.collapsed ? ' collapsed' : ''}` });
    div.dataset.gid = group.id;

    // Header row
    const hdr = el('div', { class: 'bml-group-header' });

    const chevron = el('span', { class: 'bml-group-chevron' }, '▾');
    const emoji   = el('span', { class: 'bml-group-emoji' }, group.emoji || '📂');
    const name    = el('span', { class: 'bml-group-name' }, group.name);
    const count   = el('span', { class: 'bml-group-count' }, String(group.items.length));

    const actions = el('div', { class: 'bml-group-actions' });
    const editBtn = el('button', {
      class: 'bml-icon-btn', title: 'Edit group',
      onclick: (e) => { e.stopPropagation(); openGroupModal(group.id); }
    }, '✏️');
    const delBtn = el('button', {
      class: 'bml-icon-btn danger', title: 'Delete group',
      onclick: (e) => { e.stopPropagation(); deleteGroup(group.id); }
    }, '🗑');
    actions.append(editBtn, delBtn);

    hdr.append(chevron, emoji, name, count, actions);
    hdr.addEventListener('click', () => toggleGroup(group.id));

    // Items
    const items = el('div', { class: 'bml-items' });
    for (const item of group.items) {
      items.appendChild(buildItemEl(item, group.id));
    }

    div.append(hdr, items);
    return div;
  }

  const NOTE_INFO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="8" r="1.15" fill="currentColor"/></svg>';

  // Turn dense one-line notes into readable lines without inventing content.
  function prettifyNotesText(text) {
    const raw = String(text || '').replace(/\r\n/g, '\n').trim();
    if (!raw) return '';
    if (/\n/.test(raw)) return raw;
    const parts = raw
      .replace(/\s+/g, ' ')
      .split(/(?<=[.!?])\s+(?=(?:[A-Z0-9("]|https?:\/\/))/)
      .map(s => s.trim())
      .filter(Boolean);
    if (parts.length <= 1) return raw;
    return parts.map(p => '• ' + p.replace(/^[•\-\*]\s*/, '')).join('\n');
  }

  function fillNotesView(viewEl, text) {
    viewEl.textContent = '';
    const pretty = prettifyNotesText(text);
    if (!pretty) {
      viewEl.classList.add('is-empty');
      viewEl.textContent = 'No notes yet - click to add some.';
      return;
    }
    viewEl.classList.remove('is-empty');
    pretty.split('\n').forEach((line) => {
      const row = el('div', { class: 'bml-note-line' }, line || '\u00a0');
      viewEl.appendChild(row);
    });
  }

  function openNotesModal(item) {
    if (!item) return;
    const initial = item.notes || '';
    modalMode = { type: 'notes', itemId: item.id, notesDraft: initial, notesEditing: !String(initial).trim() };
    const modal = getEl('bml-modal');
    modal?.classList.add('notes-wide');
    getEl('bml-modal-title').textContent = (item.name || 'Bookmarklet') + ' · Notes';

    const body = getEl('bml-modal-body');
    body.innerHTML = '';
    const field = el('div', { class: 'bml-field', id: 'mf-notes-field' });
    const label = el('label', { class: 'bml-label' }, 'Notes');
    const hint = el('div', {
      class: 'bml-confirm-note',
      id: 'mf-notes-hint',
      style: 'margin-top:2px'
    }, '');
    field.append(label, hint);
    body.appendChild(field);

    const renderNotesBody = () => {
      const host = getEl('mf-notes-field');
      if (!host) return;
      host.querySelector('#mf-notes-only')?.remove();
      host.querySelector('#mf-notes-view')?.remove();
      const draft = modalMode?.notesDraft ?? '';
      const editing = !!modalMode?.notesEditing;
      hint.textContent = editing
        ? 'Editing · one idea per line reads best · Save to keep changes'
        : 'Click the note to edit · one idea per line reads best';

      if (editing) {
        const ta = el('textarea', {
          class: 'bml-textarea bml-notes-textarea',
          id: 'mf-notes-only',
          placeholder: 'One step or idea per line…\n• Opens CourseLink if needed\n• Maps DE01 + OLP\n• Stops for review'
        }, draft);
        ta.addEventListener('input', () => {
          if (modalMode?.type === 'notes') modalMode.notesDraft = ta.value;
        });
        host.insertBefore(ta, hint);
        ta.focus();
        const len = ta.value.length;
        try { ta.setSelectionRange(len, len); } catch (_) {}
        return;
      }

      const view = el('div', {
        class: 'bml-notes-view',
        id: 'mf-notes-view',
        role: 'button',
        tabindex: '0',
        title: 'Click to edit'
      });
      fillNotesView(view, draft);
      const startEdit = () => {
        if (modalMode?.type !== 'notes') return;
        // Soft-format blob notes when entering edit so Save can keep the readable version.
        if (draft.trim() && !/\n/.test(draft)) {
          modalMode.notesDraft = prettifyNotesText(draft);
        }
        modalMode.notesEditing = true;
        renderNotesBody();
      };
      view.addEventListener('click', startEdit);
      view.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          startEdit();
        }
      });
      host.insertBefore(view, hint);
    };

    renderNotesBody();
    getEl('bml-modal-overlay').classList.add('open');
  }

  function buildItemEl(item, groupId) {
    const div = el('div', { class: 'bml-item' });
    div.dataset.iid = item.id;
    div.dataset.gid = groupId;

    const iconDiv = el('div', {
      class: `bml-item-icon type-${item.type}`,
      style: `background:${item.bg || BG_COLORS[0]}`
    }, item.emoji || TYPE_META[item.type]?.icon || '🔗');

    const info = el('div', { class: 'bml-item-info' });
    const nameRow = el('div', { style: 'display:flex;align-items:center;min-width:0' });
    const name = el('div', { class: 'bml-item-name' }, item.name);
    nameRow.appendChild(name);
    const slot = bmlSlotForItem(hotkeys, item.id);
    if (slot) nameRow.appendChild(el('span', { class: 'bml-hotkey-badge', title: 'Ctrl+Shift+' + slot }, slot));
    const desc = el('div', { class: 'bml-item-desc' }, getItemDesc(item));
    info.append(nameRow, desc);

    const noteWrap = el('div', { class: 'bml-note-wrap' });
    const noteBtn = el('button', {
      class: `bml-note-btn${(item.notes && String(item.notes).trim()) ? ' has-notes' : ''}`,
      type: 'button',
      title: (item.notes && String(item.notes).trim()) ? 'View notes' : 'Add notes',
      'aria-label': (item.notes && String(item.notes).trim()) ? 'View notes' : 'Add notes'
    });
    noteBtn.innerHTML = NOTE_INFO_ICON;
    noteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openNotesModal(item);
    });
    noteWrap.appendChild(noteBtn);

    const actions = el('div', { class: 'bml-item-actions' });
    const editBtn = el('button', {
      class: 'bml-icon-btn', title: 'Edit',
      onclick: (e) => { e.stopPropagation(); openItemModal(groupId, item.id); }
    }, '✏️');
    const delBtn = el('button', {
      class: 'bml-icon-btn danger', title: 'Delete',
      onclick: (e) => { e.stopPropagation(); deleteItem(groupId, item.id); }
    }, '🗑');
    actions.append(editBtn, delBtn);

    // Fixed-width trail keeps hover controls from shifting the row
    const trail = el('div', { class: 'bml-item-trail' }, noteWrap, actions);
    div.append(iconDiv, info, trail);

    // Execute on click (not on action buttons)
    div.addEventListener('click', () => executeItem(item));

    // Drag
    div.draggable = true;
    div.addEventListener('dragstart', onDragStart);
    div.addEventListener('dragover',  onDragOver);
    div.addEventListener('drop',      onDrop);
    div.addEventListener('dragend',   onDragEnd);

    return div;
  }

  function getItemDesc(item) {
    const note = item.notes && String(item.notes).trim();
    if (note) return note.length > 72 ? note.slice(0, 72) + '…' : note;
    if (!item.config) return TYPE_META[item.type]?.label || '';
    switch (item.type) {
      case 'path':    return item.config.path || 'Path navigation';
      case 'query':   return item.config.query ? `?${item.config.query}` : 'Query injector';
      case 'replace': return (item.config.find || item.config.replaceWith)
        ? `${item.config.find || ''} → ${item.config.replaceWith || ''}`
        : 'URL find & replace';
      case 'switchroot': return item.config.targetRoot || 'Switch root';
      case 'script':  return 'JS snippet';
      default: return TYPE_META[item.type]?.label || '';
    }
  }

  /* ─── Dynamic tokens ─────────────────────────────────────────────── */
  function resolveTokens(str) {
    if (!str) return str;
    return str
      .replace(/\{random:(\d+)\}/g, (_, n) => {
        const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
        let out = '';
        for (let i = 0; i < Number(n); i++) out += chars[Math.floor(Math.random() * chars.length)];
        return out;
      })
      .replace(/\{random\}/g, () => {
        const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
        let out = '';
        for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
        return out;
      })
      .replace(/\{ts\}/g, () => String(Date.now()))
      .replace(/\{date\}/g, () => new Date().toISOString().slice(0, 10));
  }

  /* ─── Execute ────────────────────────────────────────────────────── */
  function executeItem(item) {
    if (sidebarIsStale()) {
      showStalePrompt();
      return;
    }
    try {
      switch (item.type) {
        case 'path': {
          const path = resolveTokens(item.config.path || '');
          window.location.href = window.location.origin + path;
          break;
        }
        case 'query': {
          const q = resolveTokens(item.config.query || '');
          const url = window.location.href;
          window.location.href = url.includes('?')
            ? url + '&' + q
            : url + '?' + q;
          break;
        }
        case 'replace': {
          const find = item.config.find;
          const replaceWith = resolveTokens(item.config.replaceWith || '');
          if (!find) break;
          const newUrl = window.location.href.split(find).join(replaceWith);
          window.location.href = newUrl;
          break;
        }
        case 'switchroot': {
          let targetRoot = resolveTokens((item.config.targetRoot || '').replace(/\/+$/, ''));
          if (!targetRoot) break;
          if (!/^https?:\/\//i.test(targetRoot)) targetRoot = 'https://' + targetRoot;
          const url = new URL(window.location.href);
          window.location.href = targetRoot + url.pathname + url.search + url.hash;
          break;
        }
        case 'script': {
          const code = resolveTokens(item.config.code || '');
          // Strip bookmarklet wrapper if present
          const stripped = code.replace(/^javascript:/i, '').trim();
          chrome.runtime.sendMessage({ type: 'EXECUTE_SCRIPT', code: stripped }, (res) => {
            if (res?.ok) showToast('✓ Script executed', 'success');
            else showToast('Script error: ' + (res?.error || '?'), 'error');
          });
          return; // async, skip toast below
        }
      }
      showToast('✓ Done', 'success');
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    }
  }

  /* ─── Toggle sidebar ─────────────────────────────────────────────── */
  function onOutsidePointerDown(e) {
    if (!sidebarOpen) return;
    // Leave open while a modal is up (overlay owns that interaction)
    if (getEl('bml-modal-overlay')?.classList.contains('open')) return;
    if (getEl('bml-confirm-overlay')?.classList.contains('open')) return;
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    // Leave sidebar open when clicking inside a bookmarklet modal so it never shifts under the cursor
    if (path.some(n => n instanceof Element && n.id && n.id.startsWith('bml-') && n.id !== 'bml-root')) return;
    const panel = getEl('bml-panel');
    const tab = getEl('bml-tab');
    if ((panel && path.includes(panel)) || (tab && path.includes(tab))) return;
    setSidebarOpen(false);
  }

  function setSidebarOpen(open) {
    sidebarOpen = !!open;
    const sidebar = getEl('bml-sidebar');
    if (sidebar) sidebar.classList.toggle('open', sidebarOpen);
    document.removeEventListener('pointerdown', onOutsidePointerDown, true);
    // Hard-pause aurora loops while closed (keeps last frame; zero cost when idle)
    if (typeof bmlSetAuroraPaused === 'function') bmlSetAuroraPaused(!sidebarOpen);
    if (sidebarOpen) {
      document.addEventListener('pointerdown', onOutsidePointerDown, true);
      if (!sidebarIsStale()) {
        updateExtUpdateButton();
        updateGithubButton();
        maybeCheckLibraryOnOpen();
      }
      // Canvas sizes while closed can be stale - redraw once the panel is on-screen.
      if (currentTheme === 'aurora' && typeof bmlRefreshAuroraSkies === 'function') {
        requestAnimationFrame(() => bmlRefreshAuroraSkies());
      }
    }
    try { document.documentElement.style.setProperty('--bml-sidebar-offset', sidebarOpen ? '348px' : '0px'); } catch (_) {}
  }

  function toggleSidebar() {
    if (sidebarIsStale()) {
      if (sidebarOpen) setSidebarOpen(false);
      else showStalePrompt();
      return;
    }
    setSidebarOpen(!sidebarOpen);
  }

  let compactMode = true;

  function applyCompactMode(enabled) {
    compactMode = !!enabled;
    const panel = getEl('bml-panel');
    const btn = getEl('bml-compact-toggle');
    if (panel) panel.classList.toggle('compact', compactMode);
    if (btn) {
      btn.classList.toggle('active', compactMode);
      btn.title = compactMode ? 'Compact mode on - click to show descriptions' : 'Compact mode off - click to hide descriptions';
    }
  }

  function toggleCompactMode() {
    applyCompactMode(!compactMode);
    try { chrome.storage.local.set({ bml_compact_mode: compactMode }); } catch (_) {}
  }

  function initCompactMode() {
    try {
      chrome.storage.local.get('bml_compact_mode', r => {
        applyCompactMode(r && typeof r.bml_compact_mode === 'boolean' ? r.bml_compact_mode : true);
      });
    } catch (_) {
      applyCompactMode(true);
    }
  }

  function updateCollapseAllBtn() {
    const btn = getEl('bml-collapse-all');
    if (!btn) return;
    const allCollapsed = data.groups.length > 0 && data.groups.every(g => g.collapsed);
    btn.textContent = allCollapsed ? '⊞' : '⊟';
    btn.title = allCollapsed ? 'Expand all groups' : 'Collapse all groups';
  }

  function toggleAllGroups() {
    if (!data.groups.length) return;
    const allCollapsed = data.groups.every(g => g.collapsed);
    for (const g of data.groups) g.collapsed = !allCollapsed;
    saveData();
    renderGroups();
    updateCollapseAllBtn();
  }

  function toggleGroup(id) {
    const group = data.groups.find(g => g.id === id);
    if (!group) return;
    group.collapsed = !group.collapsed;
    saveData();
    renderGroups();
    updateCollapseAllBtn();
  }

  /* ─── Search ─────────────────────────────────────────────────────── */
  function onSearch(e) {
    const q = e.target.value.toLowerCase().trim();
    const sr = document.getElementById('bml-root')?.shadowRoot;
    const groups = sr?.querySelectorAll('.bml-group');
    groups?.forEach(grp => {
      let visibleCount = 0;
      grp.querySelectorAll('.bml-item').forEach(row => {
        const name = row.querySelector('.bml-item-name')?.textContent?.toLowerCase() || '';
        const desc = row.querySelector('.bml-item-desc')?.textContent?.toLowerCase() || '';
        const notes = row.querySelector('.bml-note-textarea')?.value?.toLowerCase()
          || (() => {
            const iid = row.dataset.iid;
            for (const g of data.groups) {
              const item = g.items.find(i => i.id === iid);
              if (item) return (item.notes || '').toLowerCase();
            }
            return '';
          })();
        if (!q || name.includes(q) || desc.includes(q) || notes.includes(q)) {
          row.classList.remove('search-hide');
          visibleCount++;
        } else {
          row.classList.add('search-hide');
        }
      });
      if (q) {
        grp.classList.toggle('search-empty', visibleCount === 0);
        grp.classList.toggle('search-open', visibleCount > 0);
      } else {
        grp.classList.remove('search-empty', 'search-open');
      }
    });
  }

  /* ─── Drag & Drop (reorder items) ───────────────────────────────── */
  function onDragStart(e) {
    dragState = { iid: e.currentTarget.dataset.iid, gid: e.currentTarget.dataset.gid };
    e.currentTarget.style.opacity = '0.4';
    e.dataTransfer.effectAllowed = 'move';
  }

  function onDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }

  function onDrop(e) {
    e.preventDefault();
    const targetIid = e.currentTarget.dataset.iid;
    const targetGid = e.currentTarget.dataset.gid;
    if (!dragState || dragState.iid === targetIid) return;

    // Move within/across groups
    const srcGroup  = data.groups.find(g => g.id === dragState.gid);
    const tgtGroup  = data.groups.find(g => g.id === targetGid);
    if (!srcGroup || !tgtGroup) return;

    const srcIdx = srcGroup.items.findIndex(i => i.id === dragState.iid);
    const tgtIdx = tgtGroup.items.findIndex(i => i.id === targetIid);
    if (srcIdx === -1) return;

    const [moved] = srcGroup.items.splice(srcIdx, 1);
    tgtGroup.items.splice(tgtIdx >= 0 ? tgtIdx : tgtGroup.items.length, 0, moved);

    saveData();
    renderGroups();
  }

  function onDragEnd(e) {
    e.currentTarget.style.opacity = '';
    dragState = null;
  }

  /* ─── Modal ──────────────────────────────────────────────────────── */
  function buildModal() {
    const overlay = el('div', { id: 'bml-modal-overlay' });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });

    const modal = el('div', { id: 'bml-modal' });

    const mHdr = el('div', { class: 'bml-modal-header' });
    const mTitle = el('div', { class: 'bml-modal-title', id: 'bml-modal-title' }, 'Add Group');
    const mClose = el('button', { class: 'bml-modal-close', onclick: closeModal }, '✕');
    mHdr.append(mTitle, mClose);

    const mBody = el('div', { class: 'bml-modal-body', id: 'bml-modal-body' });

    const mFoot = el('div', { class: 'bml-modal-footer' });
    const mCancel = el('button', { class: 'bml-btn bml-btn-ghost', onclick: closeModal }, 'Cancel');
    const mSave   = el('button', { class: 'bml-btn bml-btn-primary', id: 'bml-modal-save', onclick: saveModal }, 'Save');
    mFoot.append(mCancel, mSave);

    modal.append(mHdr, mBody, mFoot);
    overlay.appendChild(modal);
    return overlay;
  }

  function buildConfirmModal() {
    const overlay = el('div', { id: 'bml-confirm-overlay', 'aria-hidden': 'true' });
    const modal = el('div', { id: 'bml-confirm-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'bml-confirm-title' });

    const hdr = el('div', { class: 'bml-confirm-header' });
    const title = el('div', { class: 'bml-confirm-title', id: 'bml-confirm-title' }, 'Confirm');
    const close = el('button', { class: 'bml-modal-close', id: 'bml-confirm-close', title: 'Close', type: 'button' }, '✕');
    hdr.append(title, close);

    const body = el('div', { class: 'bml-confirm-body', id: 'bml-confirm-body' });

    const foot = el('div', { class: 'bml-confirm-footer' });
    const cancel = el('button', { class: 'bml-btn bml-btn-ghost', id: 'bml-confirm-cancel', type: 'button' }, 'Cancel');
    const ok = el('button', { class: 'bml-btn bml-btn-primary', id: 'bml-confirm-ok', type: 'button' }, 'OK');
    foot.append(cancel, ok);

    modal.append(hdr, body, foot);
    overlay.appendChild(modal);
    return overlay;
  }

  function bmlConfirmDialog({ title, bodyHtml, okLabel = 'OK', cancelLabel = 'Cancel' } = {}) {
    return new Promise(resolve => {
      const overlay = getEl('bml-confirm-overlay');
      const titleEl = getEl('bml-confirm-title');
      const bodyEl = getEl('bml-confirm-body');
      const okBtn = getEl('bml-confirm-ok');
      const cancelBtn = getEl('bml-confirm-cancel');
      const closeBtn = getEl('bml-confirm-close');
      if (!overlay || !titleEl || !bodyEl || !okBtn || !cancelBtn) {
        resolve(window.confirm(String(title || 'Confirm')));
        return;
      }

      titleEl.textContent = title || 'Confirm';
      bodyEl.innerHTML = bodyHtml || '';
      okBtn.textContent = okLabel;
      cancelBtn.textContent = cancelLabel;

      const finish = (value) => {
        overlay.classList.remove('open');
        overlay.setAttribute('aria-hidden', 'true');
        overlay.removeEventListener('click', onOverlay);
        document.removeEventListener('keydown', onKey, true);
        okBtn.removeEventListener('click', onOk);
        cancelBtn.removeEventListener('click', onCancel);
        closeBtn?.removeEventListener('click', onCancel);
        resolve(value);
      };
      const onOk = () => finish(true);
      const onCancel = () => finish(false);
      const onOverlay = (e) => { if (e.target === overlay) finish(false); };
      const onKey = (e) => {
        if (e.key === 'Escape') { e.stopPropagation(); finish(false); }
        if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      };

      overlay.addEventListener('click', onOverlay);
      document.addEventListener('keydown', onKey, true);
      okBtn.addEventListener('click', onOk);
      cancelBtn.addEventListener('click', onCancel);
      closeBtn?.addEventListener('click', onCancel);

      overlay.classList.add('open');
      overlay.setAttribute('aria-hidden', 'false');
      okBtn.focus();
    });
  }

  function openGroupModal(groupId) {
    modalMode = { type: 'group', groupId };
    const group = groupId ? data.groups.find(g => g.id === groupId) : null;
    getEl('bml-modal')?.classList.remove('notes-wide');

    getEl('bml-modal-title').textContent = group ? 'Edit Group' : 'New Group';

    const body = getEl('bml-modal-body');
    body.innerHTML = '';

    // Name
    const nameField = el('div', { class: 'bml-field' });
    nameField.append(
      el('label', { class: 'bml-label' }, 'Group Name'),
      el('input', { class: 'bml-input', id: 'mf-group-name', type: 'text',
        value: group?.name || '', placeholder: 'e.g. AEM Console' })
    );

    // Emoji picker
    const emojiField = el('div', { class: 'bml-field' });
    emojiField.append(el('label', { class: 'bml-label' }, 'Icon'));
    const grid = el('div', { class: 'bml-emoji-grid', id: 'mf-emoji-grid' });
    for (const e of EMOJIS) {
      const opt = el('div', { class: `bml-emoji-opt${(group?.emoji || '📂') === e ? ' active' : ''}` }, e);
      opt.dataset.emoji = e;
      opt.addEventListener('click', () => {
        grid.querySelectorAll('.bml-emoji-opt').forEach(x => x.classList.remove('active'));
        opt.classList.add('active');
      });
      grid.appendChild(opt);
    }
    emojiField.appendChild(grid);

    body.append(nameField, emojiField);
    getEl('bml-modal-overlay').classList.add('open');
    getEl('mf-group-name').focus();
  }

  function openItemModal(groupId, itemId) {
    modalMode = { type: 'item', groupId, itemId };
    const group = data.groups.find(g => g.id === groupId);
    const item  = itemId ? group?.items.find(i => i.id === itemId) : null;
    getEl('bml-modal')?.classList.remove('notes-wide');

    getEl('bml-modal-title').textContent = item ? 'Edit Bookmarklet' : 'New Bookmarklet';

    const body = getEl('bml-modal-body');
    body.innerHTML = '';

    // Name
    const nameField = el('div', { class: 'bml-field' });
    nameField.append(
      el('label', { class: 'bml-label' }, 'Name'),
      el('input', { class: 'bml-input', id: 'mf-item-name', type: 'text',
        value: item?.name || '', placeholder: 'e.g. OSGi Bundles' })
    );

    // Group selector
    const groupField = el('div', { class: 'bml-field' });
    const groupSelect = el('select', { class: 'bml-select', id: 'mf-item-group' });
    for (const g of data.groups) {
      const opt = el('option', { value: g.id }, `${g.emoji || '📂'} ${g.name}`);
      if (g.id === groupId) opt.selected = true;
      groupSelect.appendChild(opt);
    }
    groupField.append(el('label', { class: 'bml-label' }, 'Group'), groupSelect);

    // Type selector
    const typeField = el('div', { class: 'bml-field' });
    const typeSelect = el('select', { class: 'bml-select', id: 'mf-item-type' });
    for (const [k, v] of Object.entries(TYPE_META)) {
      const opt = el('option', { value: k }, v.label);
      if (item?.type === k) opt.selected = true;
      typeSelect.appendChild(opt);
    }
    typeField.append(el('label', { class: 'bml-label' }, 'Type'), typeSelect);

    // Dynamic config area
    const configArea = el('div', { class: 'bml-type-fields', id: 'mf-config-area' });
    function renderConfigFields(type) {
      configArea.innerHTML = '';
      const cfg = item?.config || {};
      switch (type) {
        case 'path': {
          const f = el('div', { class: 'bml-field' });
          f.append(
            el('label', { class: 'bml-label' }, 'Path'),
            el('input', { class: 'bml-input', id: 'mf-path', type: 'text',
              value: cfg.path || '', placeholder: '/system/console/bundles' })
          );
          configArea.appendChild(f);
          break;
        }
        case 'query': {
          const f = el('div', { class: 'bml-field' });
          f.append(
            el('label', { class: 'bml-label' }, 'Query string (no leading ?)'),
            el('input', { class: 'bml-input', id: 'mf-query', type: 'text',
              value: cfg.query || '', placeholder: 'nocache=true' })
          );
          configArea.appendChild(f);
          break;
        }
        case 'replace': {
          const f1 = el('div', { class: 'bml-field' });
          f1.append(
            el('label', { class: 'bml-label' }, 'Find'),
            el('input', { class: 'bml-input', id: 'mf-find', type: 'text',
              value: cfg.find || '', placeholder: 'author.prod' })
          );
          const f2 = el('div', { class: 'bml-field' });
          f2.append(
            el('label', { class: 'bml-label' }, 'Replace with'),
            el('input', { class: 'bml-input', id: 'mf-replace', type: 'text',
              value: cfg.replaceWith || '', placeholder: 'author.staging' })
          );
          configArea.append(f1, f2);
          break;
        }
        case 'script': {
          const f = el('div', { class: 'bml-field' });
          f.append(
            el('label', { class: 'bml-label' }, 'JavaScript / Bookmarklet code'),
            el('textarea', { class: 'bml-textarea', id: 'mf-code',
              placeholder: "javascript:(function(){...})();\nor just plain JS" },
              cfg.code || '')
          );
          configArea.appendChild(f);
          break;
        }
        case 'switchroot': {
          const f = el('div', { class: 'bml-field' });
          f.append(
            el('label', { class: 'bml-label' }, 'Target root (origin)'),
            el('input', { class: 'bml-input', id: 'mf-targetroot', type: 'text',
              value: cfg.targetRoot || '', placeholder: 'dev.myco.com or https://dev.myco.com' })
          );
          configArea.appendChild(f);
          break;
        }
      }
    }

    renderConfigFields(item?.type || 'path');
    typeSelect.addEventListener('change', () => renderConfigFields(typeSelect.value));

    // Emoji picker
    const emojiField = el('div', { class: 'bml-field' });
    emojiField.append(el('label', { class: 'bml-label' }, 'Icon'));
    const grid = el('div', { class: 'bml-emoji-grid', id: 'mf-item-emoji-grid' });
    const currentEmoji = item?.emoji || TYPE_META[item?.type || 'path'].icon;
    const itemEmojiList = EMOJIS.includes(currentEmoji) ? EMOJIS : [currentEmoji, ...EMOJIS];
    for (const e of itemEmojiList) {
      const opt = el('div', { class: `bml-emoji-opt${currentEmoji === e ? ' active' : ''}` }, e);
      opt.dataset.emoji = e;
      opt.addEventListener('click', () => {
        grid.querySelectorAll('.bml-emoji-opt').forEach(x => x.classList.remove('active'));
        opt.classList.add('active');
      });
      grid.appendChild(opt);
    }
    emojiField.appendChild(grid);

    // Color picker
    const colorField = el('div', { class: 'bml-field' });
    colorField.append(el('label', { class: 'bml-label' }, 'Icon background'));
    const colorRow = el('div', { class: 'bml-color-row' });
    const currentBg = item?.bg || BG_COLORS[0];
    for (const c of BG_COLORS) {
      const sw = el('div', { class: `bml-color-swatch${currentBg === c ? ' active' : ''}`,
        style: `background:${c}` });
      sw.dataset.color = c;
      sw.addEventListener('click', () => {
        colorRow.querySelectorAll('.bml-color-swatch').forEach(x => x.classList.remove('active'));
        sw.classList.add('active');
      });
      colorRow.appendChild(sw);
    }
    colorField.appendChild(colorRow);

    // Notes
    const notesField = el('div', { class: 'bml-field' });
    notesField.append(
      el('label', { class: 'bml-label' }, 'Notes'),
      el('textarea', {
        class: 'bml-textarea', id: 'mf-notes',
        placeholder: 'What does this bookmarklet do?'
      }, item?.notes || '')
    );

    body.append(nameField, groupField, typeField, configArea, notesField, emojiField, colorField);
    getEl('bml-modal-overlay').classList.add('open');
    getEl('mf-item-name').focus();
  }

  function saveModal() {
    if (!modalMode) return;

    if (modalMode.type === 'group') {
      const name  = getEl('mf-group-name')?.value?.trim();
      if (!name) { showToast('Group name required', 'error'); return; }
      const emoji = getEl('mf-emoji-grid')?.querySelector('.active')?.dataset?.emoji || '📂';

      if (modalMode.groupId) {
        const g = data.groups.find(x => x.id === modalMode.groupId);
        if (g) { g.name = name; g.emoji = emoji; }
      } else {
        data.groups.push({ id: uid(), name, emoji, collapsed: false, items: [] });
      }
    }

    if (modalMode.type === 'item') {
      const name  = getEl('mf-item-name')?.value?.trim();
      const type  = getEl('mf-item-type')?.value;
      const emoji = getEl('mf-item-emoji-grid')?.querySelector('.active')?.dataset?.emoji
                    || TYPE_META[type]?.icon || '🔗';
      const bg    = getEl('bml-modal-body')?.querySelector('.bml-color-swatch.active')?.dataset?.color
                    || BG_COLORS[0];
      const notes = getEl('mf-notes')?.value ?? '';
      if (!name) { showToast('Name required', 'error'); return; }

      const config = {};
      if (type === 'path')    config.path       = getEl('mf-path')?.value?.trim() || '';
      if (type === 'query')   config.query      = getEl('mf-query')?.value?.trim() || '';
      if (type === 'replace') { config.find = getEl('mf-find')?.value?.trim() || ''; config.replaceWith = getEl('mf-replace')?.value?.trim() || ''; }
      if (type === 'script')  config.code       = getEl('mf-code')?.value?.trim() || '';
      if (type === 'switchroot') config.targetRoot = getEl('mf-targetroot')?.value?.trim() || '';

      const group = data.groups.find(g => g.id === modalMode.groupId);
      if (!group) return;
      const targetGroupId = getEl('mf-item-group')?.value || modalMode.groupId;
      const targetGroup = data.groups.find(g => g.id === targetGroupId) || group;

      if (modalMode.itemId) {
        const idx = group.items.findIndex(i => i.id === modalMode.itemId);
        if (idx >= 0) {
          const updated = { ...group.items[idx], name, type, emoji, bg, config, notes };
          if (targetGroup.id !== group.id) {
            group.items.splice(idx, 1);
            targetGroup.items.push(updated);
          } else {
            group.items[idx] = updated;
          }
        }
      } else {
        targetGroup.items.push({ id: uid(), name, type, emoji, bg, config, notes });
      }
    }

    if (modalMode.type === 'notes') {
      const next = getEl('mf-notes-only')?.value ?? modalMode.notesDraft ?? '';
      let found = null;
      for (const g of data.groups) {
        found = g.items.find(i => i.id === modalMode.itemId);
        if (found) break;
      }
      if (!found) return;
      if ((found.notes || '') !== next) found.notes = next;
    }

    saveData();
    renderGroups();
    closeModal();
    showToast('✓ Saved', 'success');
  }

  function closeModal() {
    getEl('bml-modal-overlay')?.classList.remove('open');
    getEl('bml-modal')?.classList.remove('notes-wide');
    modalMode = null;
  }

  /* ─── Delete ─────────────────────────────────────────────────────── */
  function deleteGroup(id) {
    const g = data.groups.find(x => x.id === id);
    if (!g) return;
    if (!confirm(`Delete group "${g.name}" and all its bookmarklets?`)) return;
    const ids = new Set((g.items || []).map(i => i.id));
    const next = { ...hotkeys };
    for (const [s, itemId] of Object.entries(next)) {
      if (ids.has(itemId)) delete next[s];
    }
    hotkeys = next;
    data.groups = data.groups.filter(x => x.id !== id);
    bmlSaveHotkeys(next);
    saveData();
    renderGroups();
  }

  function deleteItem(groupId, itemId) {
    const g = data.groups.find(x => x.id === groupId);
    if (!g) return;
    g.items = g.items.filter(i => i.id !== itemId);
    bmlClearHotkeysForItem(itemId, (err, next) => {
      if (!err && next) hotkeys = next;
      saveData();
      renderGroups();
    });
  }

  /* ─── Import / Export / Refresh ──────────────────────────────────── */
  function exportData() {
    const json = JSON.stringify({ ...data, hotkeys }, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url  = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'bookmarklets.json'; a.click();
    URL.revokeObjectURL(url);
  }

  function applyImportedJson(text) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed.groups)) throw new Error('Invalid format');
    const { hotkeys: importedHotkeys, ...rest } = parsed;
    data = rest;
    const cleaned = {};
    if (importedHotkeys && typeof importedHotkeys === 'object') {
      for (const [s, id] of Object.entries(importedHotkeys)) {
        if (bmlFindItemById(data, id)) cleaned[s] = id;
      }
    }
    hotkeys = cleaned;
    saveData();
    bmlSaveHotkeys(cleaned);
    renderGroups();
  }

  function updateRefreshButton() {
    const btn = getEl('bml-refresh');
    if (!btn) return;
    chrome.storage.local.get('bml_linked_file', r => {
      const meta = r.bml_linked_file;
      if (meta?.name) {
        btn.title = 'Refresh from ' + meta.name + ' (overwrite)';
      } else {
        btn.title = 'Refresh - link bookmarklets.json on first use, then re-read it';
      }
      btn.disabled = false;
    });
  }

  function importData() {
    // Route through the File System Access bridge so Import both overwrites
    // storage AND re-links Refresh to the newly picked file path/handle.
    // A plain <input type="file"> can load JSON but cannot update the linked handle.
    showToast('Choose bookmarklets.json to link…', '');
    chrome.runtime.sendMessage({ type: 'BML_FILE_IMPORT' }, res => {
      if (chrome.runtime.lastError) {
        showToast(chrome.runtime.lastError.message, 'error');
        return;
      }
      if (res?.opened || res?.ok) {
        showToast('Pick the file in the popup…', '');
        updateRefreshButton();
        return;
      }
      showToast(res?.error || 'Import failed', 'error');
    });
  }

  function refreshData() {
    showToast('Refreshing…', '');
    chrome.runtime.sendMessage({ type: 'BML_FILE_REFRESH' }, res => {
      if (chrome.runtime.lastError) {
        showToast(chrome.runtime.lastError.message, 'error');
        return;
      }
      if (res?.applied) {
        showToast('✓ Refreshed from ' + (res.name || 'linked file'), 'success');
        updateRefreshButton();
        return;
      }
      if (res?.opened || res?.bridged) {
        showToast('Link or confirm the file in the popup…', '');
        return;
      }
      showToast(res?.error || 'Refresh failed', 'error');
    });
  }

  function updateGithubButton() {
    const btn = getEl('bml-github');
    if (!btn) return;
    chrome.storage.local.get('bml_github_sync', r => {
      const meta = r.bml_github_sync;
      if (meta?.updateAvailable) {
        btn.title = 'Update available from GitHub - click to apply';
        btn.classList.add('update');
      } else if (meta?.lastAppliedAt) {
        btn.title = 'Update bookmarklets from GitHub (last applied ' +
          new Date(meta.lastAppliedAt).toLocaleString() + ')';
        btn.classList.remove('update');
      } else {
        btn.title = 'Update bookmarklets from GitHub';
        btn.classList.remove('update');
      }
      btn.disabled = false;
      maybeToastLibraryUpdate(meta);
    });
  }

  let extUpdateToastShown = false;
  let libUpdateToastShown = false;
  let libCheckInFlight = false;
  const LIB_CHECK_THROTTLE_MS = 45 * 60 * 1000; // quiet open-check; force ☁ still cache-busts

  function maybeToastLibraryUpdate(meta) {
    if (!sidebarOpen || libUpdateToastShown) return;
    if (!meta?.updateAvailable) return;
    libUpdateToastShown = true;
    showToast('', 'success', {
      sticky: true,
      buildMsg: (host) => {
        host.classList.add('bml-toast-msg-stack');
        const line1 = document.createElement('div');
        line1.textContent = 'Bookmarklet library update available!';
        const line2 = document.createElement('div');
        const cloud = document.createElement('span');
        cloud.className = 'bml-toast-cloud';
        cloud.setAttribute('aria-hidden', 'true');
        cloud.textContent = '☁';
        line2.append('Click ', cloud, ' to apply');
        host.append(line1, line2);
      }
    });
  }

  function maybeCheckLibraryOnOpen() {
    if (libCheckInFlight) return;
    chrome.storage.local.get('bml_github_sync', r => {
      const meta = r.bml_github_sync;
      const last = meta?.lastCheckedAt || 0;
      if (Date.now() - last < LIB_CHECK_THROTTLE_MS) {
        maybeToastLibraryUpdate(meta);
        return;
      }
      libCheckInFlight = true;
      // Etag-friendly check on open; forced Check/Update still busts CDN cache.
      chrome.runtime.sendMessage({ type: 'BML_GITHUB_CHECK', force: false }, res => {
        libCheckInFlight = false;
        updateGithubButton();
        if (chrome.runtime.lastError || !res?.ok) return;
        maybeToastLibraryUpdate(res.meta || { updateAvailable: !!res.updateAvailable });
      });
    });
  }

  function updateExtUpdateButton() {
    const btn = getEl('bml-settings-btn');
    if (!btn) return;
    chrome.storage.local.get('bml_extension_update', r => {
      const meta = r.bml_extension_update;
      if (meta?.updateAvailable && meta.remoteVersion) {
        btn.title = 'Extension update available (v' + meta.remoteVersion + ') - open Settings';
        btn.classList.add('update');
        if (sidebarOpen && !extUpdateToastShown) {
          extUpdateToastShown = true;
          showToast('Extension update available: v' + meta.remoteVersion + ' - open Settings', 'success', { sticky: true });
        }
      } else {
        btn.title = 'Settings';
        btn.classList.remove('update');
      }
    });
  }

  function reloadSidebarLibrary(doneMsg) {
    bmlLoadLibrary(stored => {
      data = stored || DEFAULT_DATA;
      bmlLoadHotkeys(map => {
        hotkeys = map || {};
        if (document.getElementById('bml-root')) renderGroups();
        updateGithubButton();
        if (doneMsg) showToast(doneMsg, 'success');
      });
    });
  }

  async function updateFromGithub() {
    const btn = getEl('bml-github');
    if (btn) btn.disabled = true;
    hideToast();
    showToast('Checking GitHub…', '');
    chrome.runtime.sendMessage({ type: 'BML_GITHUB_CHECK', force: true }, async res => {
      if (chrome.runtime.lastError || !res?.ok) {
        if (btn) btn.disabled = false;
        showToast(res?.error || chrome.runtime.lastError?.message || 'GitHub check failed', 'error');
        updateGithubButton();
        return;
      }
      updateGithubButton();
      if (!res.updateAvailable) {
        if (btn) btn.disabled = false;
        showToast('Already up to date', 'success');
        return;
      }

      const hasLocal = !!(data?.groups?.length);
      if (hasLocal) {
        const ok = await bmlConfirmDialog({
          title: 'Update from GitHub',
          okLabel: 'Update from GitHub',
          cancelLabel: 'Keep current',
          bodyHtml:
            '<p>Replace bookmarklets with the latest library from GitHub?</p>' +
            '<p class="bml-confirm-note">URL-group links stay. Script edits will be overwritten.</p>'
        });
        if (!ok) {
          if (btn) btn.disabled = false;
          return;
        }
      }

      if (btn) btn.disabled = true;
      showToast('Updating from GitHub…', '');
      chrome.runtime.sendMessage({ type: 'BML_GITHUB_UPDATE', force: true }, applyRes => {
        if (btn) btn.disabled = false;
        if (chrome.runtime.lastError || !applyRes?.ok) {
          showToast(applyRes?.error || chrome.runtime.lastError?.message || 'GitHub update failed', 'error');
          updateGithubButton();
          return;
        }
        updateGithubButton();
        if (applyRes.unchanged && !applyRes.applied) {
          showToast('Already up to date', 'success');
          return;
        }
        libUpdateToastShown = false;
        reloadSidebarLibrary('✓ Updated from GitHub');
      });
    });
  }

  /* ─── Toast ──────────────────────────────────────────────────────── */
  let toastTimer;
  function hideToast() {
    clearTimeout(toastTimer);
    toastTimer = null;
    const toast = getEl('bml-toast');
    if (!toast) return;
    toast.className = '';
    toast.replaceChildren();
  }
  function showToast(msg, type = '', opts = {}) {
    const toast = getEl('bml-toast');
    if (!toast) return;
    clearTimeout(toastTimer);
    toastTimer = null;
    toast.replaceChildren();
    const text = document.createElement('span');
    text.className = 'bml-toast-msg';
    if (typeof opts.buildMsg === 'function') opts.buildMsg(text);
    else text.textContent = msg;
    toast.appendChild(text);
    const sticky = !!opts.sticky;
    if (sticky) {
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'bml-toast-close';
      close.setAttribute('aria-label', 'Dismiss');
      close.textContent = '\u00d7';
      close.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        hideToast();
      });
      toast.appendChild(close);
      toast.className = ('show sticky ' + type).trim();
      return;
    }
    toast.className = ('show ' + type).trim();
    toastTimer = setTimeout(() => hideToast(), opts.ms || 2200);
  }

  /* ─── Theme ──────────────────────────────────────────────────────── */
  function loadTheme() {
    return new Promise(res => {
      bmlLoadThemeId((themeId) => {
        currentTheme = themeId;
        const finish = () => {
          if (typeof bmlLoadAccentOverrides === 'function') {
            bmlLoadAccentOverrides((map) => {
              accentOverrides = map || {};
              res();
            });
          } else {
            res();
          }
        };
        if (typeof bmlLoadPerfLevel === 'function') {
          bmlLoadPerfLevel((perf) => {
            currentPerf = perf;
            finish();
          });
        } else {
          finish();
        }
      });
    });
  }

  function hostStyleKey() {
    try {
      const h = String(location.hostname || '').toLowerCase();
      if (h === 'cr.scs.uoguelph.ca' || h.endsWith('.cr.scs.uoguelph.ca')) return 'cr';
    } catch (_) {}
    return '';
  }

  function applyThemeToSidebar() {
    const root = document.getElementById('bml-root');
    if (!root?.shadowRoot) return;
    const accentHex = accentOverrides[currentTheme] || null;
    const theme = BML_THEMES[currentTheme] || BML_THEMES[BML_DEFAULT_THEME];
    const vars = typeof bmlResolveThemeVars === 'function'
      ? bmlResolveThemeVars(currentTheme, accentHex)
      : theme.vars;
    // Prefer a shadow <style> :host block - some sites CSP-block host style="" props.
    // MUST come AFTER SIDEBAR_CSS: that sheet starts with `:host{all:initial}` which
    // would wipe custom properties if theme vars were injected first (left Oceanic fallbacks).
    let themeStyle = root.shadowRoot.getElementById('bml-theme-vars');
    if (!themeStyle) {
      themeStyle = document.createElement('style');
      themeStyle.id = 'bml-theme-vars';
      root.shadowRoot.appendChild(themeStyle);
    } else {
      root.shadowRoot.appendChild(themeStyle); // keep last so it wins over all:initial
    }
    const perfCfg = (typeof BML_PERF_LEVELS !== 'undefined' && BML_PERF_LEVELS[currentPerf]) || { chromeBlur: '4px', modalBlur: '0px', chromeFilter: 'blur(4px)', modalFilter: 'none' };
    const decls = Object.entries(vars).map(([k, v]) => `${k}:${v}`).join(';');
    // Sidebar chrome stays solid (no glass blur) — Effects slider still controls modal overlays + aurora FPS
    themeStyle.textContent = `:host{${decls};--chrome-blur:0px;--bml-modal-blur:${perfCfg.modalBlur};--bml-chrome-filter:none;--bml-modal-filter:${perfCfg.modalFilter};color-scheme:${theme.colorScheme || 'dark'}}`;
    try {
      const hostKey = hostStyleKey();
      if (hostKey) root.setAttribute('data-bml-host', hostKey);
      else root.removeAttribute('data-bml-host');
      root.setAttribute('data-theme', currentTheme);
      bmlApplyTheme(currentTheme, root, accentHex);
      if (typeof bmlApplyPerfLevel === 'function') bmlApplyPerfLevel(currentPerf, root);
      if (typeof bmlPublishPageTheme === 'function') bmlPublishPageTheme(currentTheme, currentPerf, accentHex);
    } catch (_) {}
    // Aurora sidebar: full-panel stars + brighter animated curtains in the top band.
    try {
      const panel = root.shadowRoot.getElementById('bml-panel');
      const band = root.shadowRoot.getElementById('bml-aurora-band');
      const auroraOn = currentTheme === 'aurora';
      if (band) band.classList.toggle('is-on', auroraOn);
      if (typeof bmlSyncAuroraSky === 'function') {
        if (panel) bmlSyncAuroraSky(panel, auroraOn, { curtains: false });
        if (band) {
          bmlSyncAuroraSky(band, auroraOn, {
            curtains: true,
            headerBand: true,
            clearBg: true,
            skipStars: true
          });
        }
      }
      if (typeof bmlSetAuroraPaused === 'function') bmlSetAuroraPaused(!sidebarOpen);
      if (auroraOn && sidebarOpen && typeof bmlRefreshAuroraSkies === 'function') {
        requestAnimationFrame(() => bmlRefreshAuroraSkies());
      }
    } catch (_) {}
    // Search icon uses inline SVG + currentColor (avoids data: URI CSP issues on CR)
    const searchIcon = root.shadowRoot.getElementById('bml-search-icon');
    if (searchIcon) {
      searchIcon.style.color = vars['--on-sky-desc'] || vars['--text-muted'] || '#8b97b0';
    }
    const search = root.shadowRoot.getElementById('bml-search');
    if (search) {
      search.style.backgroundImage = 'none';
    }
  }

  /* ─── URL root matching ─────────────────────────────────────────── */
  function matchesRoot(pattern, hostname, port) {
    const hp = port && port !== '80' && port !== '443' ? `${hostname}:${port}` : hostname;
    if (pattern.startsWith('*.')) {
      const suffix = pattern.slice(1);
      return hostname.endsWith(suffix) || hostname === pattern.slice(2);
    }
    if (pattern.endsWith('.*')) {
      return hostname.startsWith(pattern.slice(0, -1));
    }
    return pattern === hostname || pattern === hp;
  }

  function isAllowedOnCurrentPage(roots) {
    if (!roots || roots.length === 0) return false;
    const hostname = window.location.hostname;
    const port     = window.location.port;
    return roots.some(p => matchesRoot(p, hostname, port));
  }

  function showSidebarIfAllowed(roots) {
    if (isAllowedOnCurrentPage(roots)) {
      if (!document.getElementById('bml-root')) {
        buildSidebar();
        applyThemeToSidebar();
      } else {
        renderGroups(); // re-render to apply URL group filtering
      }
    } else {
      // Remove sidebar if roots no longer include this page
      const existing = document.getElementById('bml-root');
      if (existing) existing.remove();
      setSidebarOpen(false);
    }
    if (sidebarIsStale()) showStalePrompt();
  }

  /* ─── Stale sidebar after extension reload ───────────────────────── */
  let sidebarStale = false;
  let stalePort = null;
  let staleWatchTimer = null;

  function extensionAlive() {
    try { return Boolean(chrome.runtime && chrome.runtime.id); }
    catch (_) { return false; }
  }

  function sidebarIsStale() {
    return sidebarStale || !extensionAlive();
  }

  function showStalePrompt() {
    sidebarStale = true;
    const sidebar = getEl('bml-sidebar');
    const tab = getEl('bml-tab');
    const banner = getEl('bml-stale');
    if (tab) {
      tab.classList.add('stale');
      tab.title = 'Sidebar is out of date. Refresh this page.';
    }
    if (sidebar) sidebar.classList.add('stale');
    if (banner) banner.classList.add('show');
    if (sidebar && !document.hidden) setSidebarOpen(true);
  }

  function markSidebarStale() {
    if (sidebarStale) {
      showStalePrompt();
      return;
    }
    sidebarStale = true;
    if (staleWatchTimer) {
      clearInterval(staleWatchTimer);
      staleWatchTimer = null;
    }
    try { stalePort?.disconnect(); } catch (_) {}
    stalePort = null;
    showStalePrompt();
  }

  function watchExtensionAlive() {
    const connect = () => {
      if (sidebarStale) return;
      if (!extensionAlive()) {
        markSidebarStale();
        return;
      }
      try {
        stalePort = chrome.runtime.connect({ name: 'bml-alive' });
        stalePort.onDisconnect.addListener(() => {
          stalePort = null;
          setTimeout(() => {
            if (sidebarStale) return;
            if (!extensionAlive()) markSidebarStale();
            else connect();
          }, 800);
        });
      } catch (_) {
        markSidebarStale();
      }
    };
    connect();
    staleWatchTimer = setInterval(() => {
      if (!extensionAlive()) markSidebarStale();
    }, 2000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (!extensionAlive()) markSidebarStale();
      else if (sidebarStale) showStalePrompt();
    });
  }

  /* ─── Listen for live root updates from popup ───────────────────── */
  chrome.runtime.onMessage.addListener((msg) => {
    if (!extensionAlive()) {
      markSidebarStale();
      return;
    }
    if (msg.type === 'BML_THEME_UPDATED') {
      currentTheme = msg.theme || BML_DEFAULT_THEME;
      applyThemeToSidebar();
    }
    if (msg.type === 'BML_PERF_UPDATED') {
      currentPerf = msg.perf || 'balanced';
      applyThemeToSidebar();
    }
    if (msg.type === 'BML_ROOTS_UPDATED') {
      if (msg.urlGroups) cachedUrlGroups = msg.urlGroups;
      if (msg.bmlData) { data = msg.bmlData; }
      if (msg.hotkeys) { hotkeys = msg.hotkeys; }
      showSidebarIfAllowed(msg.roots);
    }
    if (msg.type === 'BML_RUN_SP_SEARCH') {
      runSharePointSearchHotkey();
    }
  });

  window.addEventListener('message', (e) => {
    if (e.data?.type !== 'BML_SHOW_STALE_PROMPT') return;
    if (extensionAlive()) return;
    markSidebarStale();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (!extensionAlive()) {
      markSidebarStale();
      return;
    }
    if (area === 'sync' && changes[BML_ACCENT_KEY] && typeof bmlLoadAccentOverrides === 'function') {
      bmlLoadAccentOverrides((map) => {
        accentOverrides = map || {};
        applyThemeToSidebar();
      });
      return;
    }
    if (area === 'sync' && (changes.bml_roots || changes.bml_url_groups)) {
      getAllRoots(allRoots => showSidebarIfAllowed(allRoots));
      return;
    }
    if (area !== 'local') return;
    if (changes[BML_HOTKEYS_KEY]) {
      hotkeys = changes[BML_HOTKEYS_KEY].newValue || {};
      if (document.getElementById('bml-root')) renderGroups();
    }
    if (changes[BML_DATA_KEY] || changes[BML_PRIVATE_KEY]) {
      bmlLoadLibrary(stored => {
        data = stored || { groups: [] };
        if (document.getElementById('bml-root')) renderGroups();
      });
    }
    if (changes.bml_linked_file) updateRefreshButton();
    if (changes.bml_github_sync) {
      updateGithubButton();
      maybeToastLibraryUpdate(changes.bml_github_sync.newValue);
    }
    if (changes.bml_extension_update) updateExtUpdateButton();
    if (changes.bml_file_op_result?.newValue) {
      const r = changes.bml_file_op_result.newValue;
      if (r && r.ts && Date.now() - r.ts < 8000) {
        showToast((r.ok ? '✓ ' : '') + (r.message || (r.ok ? 'Done' : 'Failed')), r.ok ? 'success' : 'error');
        updateRefreshButton();
        updateGithubButton();
      }
    }
  });

  /* ─── Collect all roots (global + url groups) ──────────────────── */
  function getAllRoots(callback) {
    chrome.storage.sync.get(['bml_roots', 'bml_url_groups'], r => {
      const globalRoots = r['bml_roots'] || [];
      const groups      = r['bml_url_groups'] || [];
      cachedUrlGroups = groups;
      const allRoots = [...globalRoots];
      for (const g of groups) {
        for (const root of (g.roots || [])) {
          if (!allRoots.includes(root)) allRoots.push(root);
        }
      }
      callback(allRoots);
    });
  }

  /* ─── SharePoint Course Search hotkey ───────────────────────────── */
  function runSharePointSearchHotkey() {
    if (!document.getElementById('bml-root')) return;
    if (sidebarIsStale()) {
      showStalePrompt();
      return;
    }
    const item = typeof bmlFindItemById === 'function' ? bmlFindItemById(data, 'spsearch1') : null;
    if (!item) {
      showToast('Refresh the library to load Sharepoint Search', 'error');
      return;
    }
    executeItem(item);
  }

  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey && e.shiftKey && e.altKey)) return;
    if (!(e.code === 'KeyZ' || e.key === 'z' || e.key === 'Z')) return;
    if (!document.getElementById('bml-root')) return;
    e.preventDefault();
    e.stopPropagation();
    runSharePointSearchHotkey();
  }, true);

  function resumePendingSharePointSearch() {
    if (!/sharepoint\.com$/i.test(location.hostname || '')) return;
    if (!/bmlSpSearch=/i.test(location.hash || '')) return;
    const item = typeof bmlFindItemById === 'function' ? bmlFindItemById(data, 'spsearch1') : null;
    if (!item) return;
    executeItem(item);
  }

  /* ─── Init ───────────────────────────────────────────────────────── */
  Promise.all([loadData(), loadTheme()]).then(() => {
    getAllRoots(allRoots => {
      showSidebarIfAllowed(allRoots);
      watchExtensionAlive();
      resumePendingSharePointSearch();
    });
  });
})();
