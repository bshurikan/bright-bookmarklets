// course-nav.js - CourseLink Navigator overlay (admin live search + batch open)
(function () {
  if (window.__bmlCourseNavLoaded) return;
  window.__bmlCourseNavLoaded = true;

  const PREFS_KEY = 'bml_nav_prefs';
  const FAV_KEY = 'bml_nav_favorites';
  const RECENT_KEY = 'bml_nav_recent';
  const RECENT_LIMIT = 30;
  const DESTINATIONS = [
    { id: 'home', group: 'Main', label: 'Homepage', path: '/d2l/home/{OU}' },
    { id: 'discussions', group: 'Main', label: 'Discussions', path: '/d2l/le/{OU}/discussions/List' },
    { id: 'dropbox', group: 'Main', label: 'Dropbox', path: '/d2l/lms/dropbox/admin/folders_manage.d2l?ou={OU}' },
    { id: 'grades', group: 'Main', label: 'Grades', path: '/d2l/lms/grades/admin/manage/gradeslist.d2l?ou={OU}' },
    { id: 'quizzes', group: 'Main', label: 'Quizzes', path: '/d2l/lms/quizzing/admin/quizzes_manage.d2l?ou={OU}' },
    { id: 'classlist', group: 'More', label: 'Classlist', path: '/d2l/lms/classlist/classlist.d2l?ou={OU}' },
    { id: 'groups', group: 'More', label: 'Groups', path: '/d2l/lms/group/group_list.d2l?ou={OU}' },
    { id: 'content', group: 'More', label: 'Content', path: '/d2l/le/content/{OU}/Home' },
    { id: 'files', group: 'More', label: 'Manage Files', path: '/d2l/lp/manageFiles/main.d2l?ou={OU}' },
    { id: 'news', group: 'More', label: 'Announcements', path: '/d2l/lms/news/main.d2l?ou={OU}' },
    { id: 'rubrics', group: 'More', label: 'Rubrics', path: '/d2l/lp/rubrics/list.d2l?ou={OU}' },
    { id: 'admin', group: 'Admin', label: 'Course Admin', path: '/d2l/lp/cmc/main.d2l?ou={OU}' },
    { id: 'offering', group: 'Admin', label: 'Offering Info', path: '/d2l/lp/manageCourses/course_offering_info_viewedit.d2l?ou={OU}' },
    { id: 'importexport', group: 'Admin', label: 'Import/Export', path: '/d2l/lms/importExport/import_export.d2l?ou={OU}' },
    { id: 'dates', group: 'Admin', label: 'Manage Dates', path: '/d2l/lms/manageDates/date_manager.d2l?ou={OU}' },
    { id: 'widgets', group: 'Admin', label: 'Widgets', path: '/d2l/lp/homepage/admin/widget/widget_manage.d2l?ou={OU}' }
  ];

  const CSS = `
:host{all:initial;color:var(--text,#e8eef8);-webkit-text-fill-color:currentColor;font-family:"Segoe UI Variable","Segoe UI",system-ui,sans-serif;font-size:13px;line-height:1.35}
*{box-sizing:border-box;font-family:inherit}
#ov{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:24px;padding-right:calc(var(--bml-sidebar-offset,0px) + 24px);background:rgba(6,10,22,.58);opacity:0;pointer-events:none;transition:opacity .18s;backdrop-filter:var(--bml-modal-filter,blur(8px))}
#ov.open{opacity:1;pointer-events:all}
#box{width:min(760px,100%);height:min(88vh,760px);max-height:min(88vh,820px);display:flex;flex-direction:column;background:var(--modal-bg,linear-gradient(165deg,#1b2742 0%,#12182a 58%,#101624 100%));border:1px solid var(--border,#2a3854);border-radius:20px;box-shadow:var(--shadow,0 30px 80px rgba(0,0,0,.5)),inset 0 1px 0 rgba(255,255,255,.06);overflow:hidden;color:var(--text,#e8eef8);transform:translateY(8px) scale(.985);transition:transform .2s}
:host([data-theme="light"]) #box{box-shadow:var(--shadow,0 22px 50px rgba(20,24,40,.16))}
:host([data-theme="light"]) .tabs,:host([data-theme="light"]) .results,:host([data-theme="light"]) textarea{background:var(--surface,#f0f1f5)}
:host([data-theme="light"]) .opts input[type=checkbox]::after{background:#fff}
:host([data-theme="aurora"]) #box{box-shadow:0 30px 80px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.06),0 0 0 1px rgba(79,209,197,.08)}
#ov.open #box{transform:none}
.hd{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px 14px;border-bottom:1px solid var(--border-subtle,#243049)}
.brand{display:flex;align-items:center;gap:12px;min-width:0}
.mark{width:40px;height:40px;border-radius:14px;flex:0 0 auto;display:flex;align-items:center;justify-content:center;color:var(--accent,#4fd1c5);background:var(--accent-softer,rgba(79,209,197,.12));border:1px solid var(--accent-border,rgba(79,209,197,.35))}
:host([data-theme="aurora"]) .mark{background:linear-gradient(145deg,rgba(79,209,197,.22),rgba(138,92,255,.16));box-shadow:0 0 18px rgba(79,209,197,.16)}
.mark svg{display:block}
.hd h1{margin:0;font-size:16px;font-weight:700;letter-spacing:-.02em;color:var(--heading,#eef2f8);-webkit-text-fill-color:var(--heading,#eef2f8);background:none}
.hd p{margin:2px 0 0;font-size:12px;line-height:1.35;color:var(--text-muted,#8b97b0)}
#stale{display:none;padding:28px 24px 24px;flex-direction:column;gap:12px}
#box.stale .tabs,#box.stale .body,#box.stale .dest,#box.stale .opts,#box.stale .ft,#box.stale .status{display:none}
#box.stale #stale{display:flex}
#stale p{margin:0;font-size:13px;line-height:1.45;color:var(--text,#e8eef8)}
#stale .btn{align-self:flex-start}
.x{width:32px;height:32px;border:1px solid var(--border,#2a3854);background:var(--raised,#182338);color:var(--text-muted,#8b97b0);font-size:18px;line-height:1;cursor:pointer;padding:0;border-radius:10px;display:flex;align-items:center;justify-content:center;flex:0 0 auto}
.x:hover{background:var(--accent-softer,rgba(79,209,197,.12));border-color:var(--accent-border,var(--accent,#4fd1c5));color:var(--accent-bright,var(--accent,#4fd1c5))}
.tabs{display:flex;gap:4px;margin:12px 18px 0;padding:4px;border-radius:999px;border:1px solid var(--border-subtle,#243049);background:var(--well,var(--raised,#182338))}
.tab{flex:1;padding:8px 10px;border-radius:999px;border:1px solid transparent;background:transparent;color:var(--text-muted,#8b97b0);font-weight:700;font-size:12px;cursor:pointer}
.tab:hover{color:var(--heading,#fff);background:var(--hover,#1b2740)}
.tab.on{background:var(--accent-softer,rgba(79,209,197,.12));border-color:var(--accent-border,rgba(79,209,197,.35));color:var(--accent-bright,var(--accent,#4fd1c5));box-shadow:0 0 0 1px var(--accent-softer,rgba(79,209,197,.08))}
.body{padding:14px 18px 12px;overflow:auto;flex:1;min-height:0;display:flex;flex-direction:column;scrollbar-width:thin;scrollbar-color:var(--accent,#4fd1c5) transparent}
.body::-webkit-scrollbar,.results::-webkit-scrollbar,textarea::-webkit-scrollbar{width:6px;height:6px}
.body::-webkit-scrollbar-thumb,.results::-webkit-scrollbar-thumb,textarea::-webkit-scrollbar-thumb{background:var(--accent,#4fd1c5);border-radius:999px}
.body::-webkit-scrollbar-track,.results::-webkit-scrollbar-track,textarea::-webkit-scrollbar-track{background:transparent}
.pane{display:none;flex:1;min-height:0;height:auto;flex-direction:column}
.pane.on{display:flex}
.ous-heads,.ous-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.ous-heads{margin:0 0 8px;align-items:center}
.ous-heads .lbl{margin:0}
.ous-grid{flex:1;min-height:0}
.ous-col{display:flex;flex-direction:column;min-height:0}
.ous-head{display:flex;gap:8px;align-items:center;justify-content:space-between;min-height:28px}
.ous-head .lbl{margin:0}
.ous-col textarea,.ous-col .results,.ous-grid .results{flex:1;min-height:0}
.codes-tools{display:flex;gap:10px;align-items:end;margin:0 0 12px}
.codes-tools .sem{flex:0 0 168px}
.codes-tools .btn{flex:0 0 auto;white-space:nowrap}
.codes-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;flex:1;min-height:0}
.codes-col{display:flex;flex-direction:column;min-height:0}
.codes-col textarea{flex:1}
label.lbl{display:block;font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--text-muted,#8b97b0);margin:0 0 6px}
input[type=text],textarea,select,.dest-btn{width:100%;border:1px solid var(--border,#2a3854);background:var(--input,#0e1626);color:var(--text,#e8eef8);border-radius:12px;padding:10px 12px;font-size:13px;outline:none}
input[type=text]::placeholder,textarea::placeholder{color:var(--text-muted,#8b97b0);opacity:.72}
input[type=text]:focus,textarea:focus,select:focus,.dest-btn:focus,.dest.open .dest-btn{border-color:var(--accent,#4fd1c5);box-shadow:0 0 0 3px var(--accent-soft,rgba(79,209,197,.18))}
textarea{flex:1;min-height:0;resize:none;font-family:Consolas,ui-monospace,monospace;font-size:12px;background:var(--well,var(--input,#0e1626))}
select,.dest-btn{appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--accent,#4fd1c5) 50%),linear-gradient(135deg,var(--accent,#4fd1c5) 50%,transparent 50%);background-position:calc(100% - 16px) 50%,calc(100% - 11px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat;padding-right:28px;text-align:left;cursor:pointer}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.search-field{position:relative;margin:0 0 10px}
.search-field .q-icon{position:absolute;left:12px;top:50%;transform:translateY(-50%);color:var(--text-muted,#8b97b0);display:flex;pointer-events:none}
.search-field input[type=text]{width:100%;padding:12px 38px}
.find-tools{display:flex;gap:8px;align-items:center;margin:0 0 12px;min-height:32px}
.find-tools .spacer{flex:1}
.find-tools .btn{flex:0 0 auto;white-space:nowrap;padding:7px 12px}
.idle-toggle{display:flex;flex:0 0 auto;border:1px solid var(--border,#2a3854);border-radius:999px;overflow:hidden;background:var(--input,#0e1626)}
.idle-toggle[hidden]{display:none}
.idle-toggle button{border:0;background:transparent;color:var(--text-muted,#8b97b0);font-size:11px;font-weight:700;padding:7px 10px;cursor:pointer}
.idle-toggle button.on{background:var(--accent-softer,rgba(79,209,197,.12));color:var(--accent-bright,var(--accent,#4fd1c5))}
.q-clear{position:absolute;right:5px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--text-muted,#8b97b0);font-size:16px;line-height:1;cursor:pointer;padding:2px 5px;border-radius:6px}
.q-clear:hover{background:var(--hover,#1b2740);color:var(--heading,#fff)}
.q-clear[hidden]{display:none}
.chip{flex:0 0 auto;font-size:11px;font-weight:700;padding:4px 8px;border-radius:999px;background:var(--accent-softer,rgba(79,209,197,.12));color:var(--accent-bright,var(--accent,#4fd1c5));white-space:nowrap}
.chip:empty{display:none}
.hint{font-size:11px;color:var(--text-faint,var(--text-muted,#8b97b0));margin:8px 0 0}
.results{border:1px solid var(--border-subtle,#243049);border-radius:14px;background:var(--well,var(--raised,#182338));flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--accent,#4fd1c5) transparent}
.load{display:flex;align-items:center;justify-content:center;gap:10px;padding:16px 12px;color:var(--text-muted,#8b97b0);font-size:12px}
.spin{width:16px;height:16px;border:2px solid var(--border,#2a3854);border-top-color:var(--accent,#4fd1c5);border-radius:50%;animation:bmlspin .7s linear infinite}
@keyframes bmlspin{to{transform:rotate(360deg)}}
.item{display:flex;gap:8px;align-items:center;padding:8px 12px;border-bottom:1px solid var(--border-subtle,#243049);cursor:pointer;user-select:none}
.item:last-child{border-bottom:0}
.item:hover,.item.sel{background:var(--accent-softer,rgba(79,209,197,.10))}
.item input{margin:0;flex:0 0 auto}
.item > div{min-width:0}
.item label > div{min-width:0;flex:1}
.item .nm{font-weight:650;font-size:13px;line-height:1.3;color:var(--heading,#eef2f8);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.item .meta{font-size:11px;line-height:1.3;color:var(--text-muted,#8b97b0);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.item .ou{margin-left:auto;font-family:Consolas,ui-monospace,monospace;font-size:11px;color:var(--accent,#4fd1c5);white-space:nowrap}
.pin{border:0;background:transparent;color:var(--text-muted,#8b97b0);font-size:15px;line-height:1;cursor:pointer;padding:2px 4px;border-radius:6px}
.pin:hover,.pin.on{color:var(--accent,#4fd1c5)}
.dest{margin:12px 18px 0;position:relative;flex:0 0 auto}
.dest.hold{visibility:hidden}
.dest[hidden],.opts[hidden],.opts label[hidden],.ft .btn[hidden]{display:none}
.dest-menu{display:none;position:absolute;left:0;right:0;bottom:calc(100% + 6px);z-index:5;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:10px;border:1px solid var(--border,#2a3854);border-radius:14px;background:var(--modal-bg,var(--panel,#121a2b));box-shadow:var(--shadow,0 18px 50px rgba(0,0,0,.45))}
.dest.open .dest-menu{display:grid}
.dest-col h3{margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.02em;color:var(--text-muted,#8b97b0)}
.dest-opt{display:block;width:100%;border:0;background:transparent;color:var(--text,#e8eef8);text-align:left;padding:6px 8px;border-radius:6px;font-size:12px;cursor:pointer}
.dest-opt:hover,.dest-opt:focus{background:var(--hover,#1b2740);color:var(--heading,#fff);outline:none}
.dest-opt.on{background:var(--accent-softer,rgba(79,209,197,.12));color:var(--accent-bright,var(--accent,#4fd1c5));font-weight:700}
.opts{display:flex;flex-wrap:wrap;gap:10px 16px;margin:12px 18px;align-items:center;flex:0 0 auto}
.opts label{display:flex;gap:8px;align-items:center;font-size:12px;color:var(--text-muted,#8b97b0);cursor:pointer}
.opts input[type=checkbox]{appearance:none;width:34px;height:20px;margin:0;border-radius:999px;border:1px solid var(--border,#2a3854);background:var(--raised,#182338);position:relative;cursor:pointer;flex:0 0 auto}
.opts input[type=checkbox]::after{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:var(--text,#e8eef8);box-shadow:0 1px 2px rgba(0,0,0,.28);transition:transform .15s}
.opts input[type=checkbox]:checked{background:var(--accent,#4fd1c5);border-color:var(--accent,#4fd1c5)}
.opts input[type=checkbox]:checked::after{transform:translateX(14px);background:var(--on-accent,#04141a)}
.opts input[type=checkbox]:focus-visible{box-shadow:0 0 0 3px var(--accent-soft,rgba(79,209,197,.18))}
input[type=checkbox]{accent-color:var(--accent,#4fd1c5)}
.ft{display:flex;gap:12px;justify-content:space-between;align-items:center;padding:12px 18px 16px;border-top:1px solid var(--border-subtle,#243049)}
.ft .left,.ft .right{display:flex;gap:8px;flex:0 0 auto;flex-wrap:nowrap}
button.btn{padding:9px 14px;border-radius:10px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid var(--border,#2a3854);background:transparent;color:var(--text-muted,#8b97b0)}
button.btn:hover{border-color:var(--accent-border,var(--accent,#4fd1c5));color:var(--accent,#4fd1c5);background:var(--accent-softer,rgba(79,209,197,.12))}
button.primary{border:0;background:var(--btn-primary-bg,linear-gradient(100deg,#4fd1c5,#33bbff 55%,#8a5cff));color:var(--on-accent,#04141a);box-shadow:var(--btn-primary-glow,0 8px 18px rgba(79,209,197,.18))}
button.primary:hover{filter:brightness(1.06);color:var(--on-accent,#04141a)}
button:disabled{opacity:.5;cursor:default}
.status{flex:1;min-width:0;font-size:11px;line-height:1.35;color:var(--text-muted,#8b97b0);text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.status.err{color:#ff8b8b}
`;

  let host = null;
  let shadow = null;
  let open = false;
  let tab = 'find';
  let prefs = { dest: ['home'], replace: false, keepOpen: true, semester: '', newTab: true, idleList: 'recent' };
  let results = [];
  let selected = new Set();
  let selectAnchor = null;
  let origin = 'https://courselink.uoguelph.ca';
  let searchTimer = null;
  let searchSeq = 0;
  let searchWait = null;
  let destId = 'home';
  let searching = false;
  let favorites = [];
  let recent = [];
  let lastResolvedOus = [];
  let navUserId = 'local';
  let showingFavorites = false;
  let showingRecent = false;

  function $(id) { return shadow.getElementById(id); }

  function send(msg) {
    return new Promise((resolve, reject) => {
      chrome.runtime.sendMessage(msg, res => {
        const err = chrome.runtime.lastError;
        if (err) { reject(new Error(err.message)); return; }
        if (!res || res.ok === false) { reject(new Error(res?.error || 'Request failed')); return; }
        resolve(res);
      });
    });
  }

  function loadPrefs() {
    return new Promise(resolve => {
      chrome.storage.local.get(PREFS_KEY, r => {
        const stored = r[PREFS_KEY] || {};
        prefs = { dest: ['home'], replace: false, keepOpen: true, semester: '', newTab: true, idleList: 'recent', ...stored };
        // Recent is the default idle list. Older saves used Favorites only because that was the first default.
        if (stored.idleListRev !== 2) prefs.idleList = 'recent';
        else if (prefs.idleList !== 'favorites') prefs.idleList = 'recent';
        prefs.idleListRev = 2;
        if (!Array.isArray(prefs.dest) || !prefs.dest.length) prefs.dest = ['home'];
        if (stored.idleListRev !== 2) savePrefs();
        resolve(prefs);
      });
    });
  }

  function savePrefs() {
    chrome.storage.local.set({ [PREFS_KEY]: prefs });
  }

  function loadFavorites() {
    return new Promise(resolve => {
      chrome.storage.local.get(FAV_KEY, r => {
        const all = r[FAV_KEY] && typeof r[FAV_KEY] === 'object' ? r[FAV_KEY] : {};
        favorites = Array.isArray(all[navUserId]) ? all[navUserId] : [];
        resolve(favorites);
      });
    });
  }

  function saveFavorites() {
    chrome.storage.local.get(FAV_KEY, r => {
      const all = r[FAV_KEY] && typeof r[FAV_KEY] === 'object' ? r[FAV_KEY] : {};
      all[navUserId] = favorites;
      chrome.storage.local.set({ [FAV_KEY]: all });
    });
  }

  function loadRecent() {
    return new Promise(resolve => {
      chrome.storage.local.get(RECENT_KEY, r => {
        const all = r[RECENT_KEY] && typeof r[RECENT_KEY] === 'object' ? r[RECENT_KEY] : {};
        recent = Array.isArray(all[navUserId]) ? all[navUserId] : [];
        resolve(recent);
      });
    });
  }

  function saveRecent() {
    chrome.storage.local.get(RECENT_KEY, r => {
      const all = r[RECENT_KEY] && typeof r[RECENT_KEY] === 'object' ? r[RECENT_KEY] : {};
      all[navUserId] = recent;
      chrome.storage.local.set({ [RECENT_KEY]: all });
    });
  }

  function courseSnapshot(course) {
    const id = String(course?.id || '').trim();
    if (!id) return null;
    return {
      id,
      code: course.code || '',
      name: course.name || '',
      semester: course.semester || '',
      alias: course.alias || ''
    };
  }

  function rememberRecent(courses) {
    const incoming = (courses || []).map(courseSnapshot).filter(Boolean);
    if (!incoming.length) return;
    const seen = new Set(incoming.map(c => c.id));
    recent = [...incoming, ...recent.filter(c => !seen.has(String(c.id)))].slice(0, RECENT_LIMIT);
    saveRecent();
  }

  function coursesForOpen(ous) {
    const pool = [...results, ...favorites, ...recent, ...lastResolvedOus];
    return (ous || []).map(ou => pool.find(c => String(c.id) === String(ou)) || { id: String(ou) });
  }

  function isFavorite(id) {
    return favorites.some(c => String(c.id) === String(id));
  }

  function toggleFavorite(course) {
    const id = String(course.id);
    if (isFavorite(id)) favorites = favorites.filter(c => String(c.id) !== id);
    else {
      favorites = [{
        id,
        code: course.code || '',
        name: course.name || '',
        semester: course.semester || '',
        alias: course.alias || ''
      }, ...favorites.filter(c => String(c.id) !== id)];
    }
    saveFavorites();
    if (showingFavorites) {
      results = favorites.slice();
      selected = new Set([...selected].filter(x => results.some(c => c.id === x)));
    }
    renderResults();
    setStatus(isFavorite(id) ? 'Pinned ' + (course.code || course.name || id) : 'Unpinned ' + (course.code || course.name || id));
  }

  function syncIdleToggle() {
    const wrap = $('idle-toggle');
    if (!wrap) return;
    const idle = tab === 'find' && !$('q')?.value.trim();
    wrap.hidden = !idle;
    wrap.querySelectorAll('button').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.idle === prefs.idleList);
    });
  }

  function showIdleList() {
    showingFavorites = prefs.idleList !== 'recent';
    showingRecent = prefs.idleList === 'recent';
    searching = false;
    results = (showingRecent ? recent : favorites).slice();
    selected = new Set();
    selectAnchor = null;
    syncIdleToggle();
    renderResults();
    setStatus('');
  }

  function showFavorites() {
    showIdleList();
  }

  function applyTheme() {
    if (!host) return;
    const finish = (themeId, accent, perf) => {
      if (typeof bmlApplyTheme === 'function') bmlApplyTheme(themeId, host, accent);
      if (typeof bmlApplyPerfLevel === 'function') bmlApplyPerfLevel(perf, host);
    };
    if (typeof bmlLoadThemeId === 'function') {
      bmlLoadThemeId(themeId => {
        const afterAccent = (map) => {
          const accent = map && map[themeId];
          if (typeof bmlLoadPerfLevel === 'function') bmlLoadPerfLevel(perf => finish(themeId, accent, perf));
          else finish(themeId, accent, 'balanced');
        };
        if (typeof bmlLoadAccentOverrides === 'function') bmlLoadAccentOverrides(afterAccent);
        else afterAccent({});
      });
    }
  }

  function destUrl(ou, destId) {
    const dest = DESTINATIONS.find(d => d.id === destId) || DESTINATIONS[0];
    return origin.replace(/\/$/, '') + dest.path.replace(/\{OU\}/g, ou);
  }

  function selectedDestIds() {
    return [destId || 'home'];
  }

  function destLabel(id) {
    const dest = DESTINATIONS.find(d => d.id === id) || DESTINATIONS[0];
    return dest.label;
  }

  function closeDestMenu() {
    const wrap = $('dest-wrap');
    if (wrap) wrap.classList.remove('open');
    const btn = $('dest');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function setDest(id) {
    destId = DESTINATIONS.some(d => d.id === id) ? id : 'home';
    const btn = $('dest');
    if (btn) btn.textContent = destLabel(destId);
    shadow.querySelectorAll('.dest-opt').forEach(el => el.classList.toggle('on', el.dataset.id === destId));
    prefs.dest = [destId];
    savePrefs();
    closeDestMenu();
  }

  function setStatus(text, isErr) {
    const el = $('status');
    if (!el) return;
    el.textContent = text || '';
    el.title = text || '';
    el.classList.toggle('err', !!isErr);
  }

  function countLabel() {
    const n = results.length;
    if (showingRecent) return n + ' recent';
    if (showingFavorites) {
      if (searching) return n ? (n + ' favorite' + (n === 1 ? '' : 's') + ' · updating') : 'Updating…';
      return n + ' favorite' + (n === 1 ? '' : 's');
    }
    if (searching && !n) return 'Searching…';
    if (!n) return 'No matches';
    return n + ' course' + (n === 1 ? '' : 's') + (searching ? ' · updating' : '');
  }

  function updateCountChip() {
    const chip = $('count-chip');
    if (!chip) return;
    chip.textContent = tab === 'find' ? countLabel() : '';
  }

  function renderDestinations() {
    const wanted = (prefs.dest && prefs.dest[0]) || 'home';
    destId = DESTINATIONS.some(d => d.id === wanted) ? wanted : 'home';
    const btn = $('dest');
    const menu = $('dest-menu');
    if (btn) btn.textContent = destLabel(destId);
    if (!menu) return;
    menu.innerHTML = '';
    const groups = [];
    for (const d of DESTINATIONS) {
      if (!groups.includes(d.group)) groups.push(d.group);
    }
    for (const group of groups) {
      const col = document.createElement('div');
      col.className = 'dest-col';
      const heading = document.createElement('h3');
      heading.textContent = group;
      col.appendChild(heading);
      for (const d of DESTINATIONS.filter(item => item.group === group)) {
        const opt = document.createElement('button');
        opt.type = 'button';
        opt.className = 'dest-opt' + (d.id === destId ? ' on' : '');
        opt.dataset.id = d.id;
        opt.textContent = d.label;
        opt.addEventListener('click', () => setDest(d.id));
        col.appendChild(opt);
      }
      menu.appendChild(col);
    }
  }

  function syncSelectionDom() {
    const box = $('results');
    if (!box) return;
    [...box.querySelectorAll('.item')].forEach((row, i) => {
      const course = results[i];
      if (!course) return;
      const on = selected.has(course.id);
      row.classList.toggle('sel', on);
      const cb = row.querySelector('input[type=checkbox]');
      if (cb) cb.checked = on;
    });
  }

  function selectCourse(course, e) {
    const ids = results.map(c => c.id);
    const idx = ids.indexOf(course.id);
    const additive = !!(e && (e.ctrlKey || e.metaKey));
    if (e && e.shiftKey && selectAnchor != null) {
      const from = ids.indexOf(selectAnchor);
      if (from >= 0 && idx >= 0) {
        if (!additive) selected = new Set();
        const lo = Math.min(from, idx);
        const hi = Math.max(from, idx);
        for (let i = lo; i <= hi; i++) selected.add(ids[i]);
      }
    } else if (additive) {
      if (selected.has(course.id)) selected.delete(course.id);
      else selected.add(course.id);
      selectAnchor = course.id;
    } else {
      selected = new Set([course.id]);
      selectAnchor = course.id;
    }
    syncSelectionDom();
  }

  function renderResults() {
    updateCountChip();
    const box = $('results');
    box.innerHTML = '';
    if (searching && !results.length) {
      const load = document.createElement('div');
      load.className = 'load';
      load.innerHTML = '<div class="spin" aria-hidden="true"></div><span>Looking up courses…</span>';
      box.appendChild(load);
      return;
    }
    if (!results.length) {
      const empty = document.createElement('div');
      empty.className = 'item';
      empty.style.cursor = 'default';
      empty.innerHTML = '<div class="meta"></div>';
      empty.querySelector('.meta').textContent = showingRecent
        ? 'No recent courses yet. Open a course and it will show up here.'
        : showingFavorites
          ? 'No favorites yet. Search for a course, then click the star to pin it here.'
          : 'No matches yet. Try a code, name, nickname, or OU.';
      box.appendChild(empty);
      return;
    }
    for (const course of results) {
      const row = document.createElement('div');
      row.className = 'item' + (selected.has(course.id) ? ' sel' : '');
      const label = document.createElement('label');
      label.style.cssText = 'display:flex;gap:8px;align-items:center;flex:1;min-width:0;cursor:pointer';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selected.has(course.id);
      cb.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        selectCourse(course, e);
      });
      const info = document.createElement('div');
      const title = course.name || course.code || ('OU ' + course.id);
      info.innerHTML = '<div class="nm"></div><div class="meta"></div>';
      info.querySelector('.nm').textContent = title;
      info.querySelector('.nm').title = title;
      const bits = [];
      if (course.code && course.name && course.code !== course.name) bits.push(course.code);
      if (course.alias) bits.push('aka ' + course.alias);
      if (course.missing) bits.push('not found');
      if (course.isActive === false) bits.push('inactive');
      info.querySelector('.meta').textContent = bits.join(' · ') || 'Course offering';
      label.append(cb, info);
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.className = 'pin' + (isFavorite(course.id) ? ' on' : '');
      pin.textContent = isFavorite(course.id) ? '★' : '☆';
      pin.title = isFavorite(course.id) ? 'Unpin course' : 'Pin course';
      pin.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleFavorite(course);
      });
      const ou = document.createElement('div');
      ou.className = 'ou';
      ou.textContent = course.id;
      ou.title = 'Click to copy OU';
      ou.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        navigator.clipboard?.writeText(course.id).then(() => setStatus('Copied OU ' + course.id)).catch(() => {});
      });
      row.addEventListener('click', (e) => {
        if (e.target.closest('.pin') || e.target.closest('.ou')) return;
        selectCourse(course, e);
      });
      row.addEventListener('dblclick', () => {
        selected = new Set([course.id]);
        selectAnchor = course.id;
        openSelected();
      });
      row.append(label, pin, ou);
      box.appendChild(row);
    }
    if (searching) {
      const more = document.createElement('div');
      more.className = 'load';
      more.style.padding = '10px 12px';
      more.innerHTML = '<div class="spin" aria-hidden="true"></div><span>Looking up more semesters…</span>';
      box.appendChild(more);
    }
  }

  function currentSemesterCode(d = new Date()) {
    const y = String(d.getFullYear() % 100).padStart(2, '0');
    const m = d.getMonth() + 1;
    const term = m <= 4 ? 'W' : m <= 8 ? 'S' : 'F';
    return term + y;
  }

  function defaultSemesterCode(d = new Date()) {
    const m = d.getMonth() + 1;
    // Late in a term, staff are usually building the next offering.
    if (m === 4 || m === 8 || m === 12) {
      const order = ['W', 'S', 'F'];
      const current = currentSemesterCode(d);
      const idx = order.indexOf(current[0]);
      let year = parseInt(current.slice(1), 10);
      const nextIdx = (idx + 1) % 3;
      if (nextIdx === 0) year = (year + 1) % 100;
      return order[nextIdx] + String(year).padStart(2, '0');
    }
    return currentSemesterCode(d);
  }

  function semesterChoices() {
    const order = ['W', 'S', 'F'];
    let code = currentSemesterCode();
    // Include the next term so December can target the coming winter offering.
    const idx = order.indexOf(code[0]);
    let year = parseInt(code.slice(1), 10);
    let termIdx = (idx + 1) % 3;
    if (termIdx === 0) year = (year + 1) % 100;
    const out = [];
    for (let i = 0; i < 10; i++) {
      out.push(order[termIdx] + String(year).padStart(2, '0'));
      termIdx -= 1;
      if (termIdx < 0) {
        termIdx = 2;
        year = (year + 99) % 100;
      }
    }
    return out;
  }

  function fillSemesterSelect() {
    const sel = $('code-sem');
    if (!sel) return;
    const choices = semesterChoices();
    const wanted = prefs.semester && (prefs.semester === 'ANY' || choices.includes(prefs.semester))
      ? prefs.semester
      : defaultSemesterCode();
    sel.innerHTML = '<option value="ANY">Any (latest)</option>' +
      choices.map(code => '<option value="' + code + '">' + code + '</option>').join('');
    sel.value = wanted === 'ANY' || choices.includes(wanted) ? wanted : choices[0];
  }

  function syncSearchClear() {
    const btn = $('q-clear');
    if (btn) btn.hidden = !$('q').value;
  }

  function clearSearch() {
    clearTimeout(searchTimer);
    $('q').value = '';
    syncSearchClear();
    showFavorites();
    $('q').focus();
  }

  function setTab(next) {
    tab = next;
    shadow.querySelectorAll('.tab').forEach(el => el.classList.toggle('on', el.dataset.tab === tab));
    shadow.querySelectorAll('.pane').forEach(el => el.classList.toggle('on', el.dataset.pane === tab));
    const codesOnly = tab === 'codes';
    const destWrap = $('dest-wrap');
    if (destWrap) {
      destWrap.hidden = codesOnly;
      destWrap.classList.toggle('hold', tab === 'urls');
    }
    if ($('opts')) $('opts').hidden = codesOnly;
    if ($('newtab-wrap')) $('newtab-wrap').hidden = !(tab === 'find' || tab === 'ous');
    if ($('close-cl')) $('close-cl').hidden = codesOnly;
    if ($('open')) $('open').hidden = codesOnly;
    closeDestMenu();
    if (tab === 'find') {
      syncIdleToggle();
      $('q').focus();
    }
    if (tab === 'ous') {
      if (!$('ou-preview').childElementCount) {
        $('ou-preview').innerHTML = '<div class="item" style="cursor:default"><div class="meta">Looked-up course names appear here.</div></div>';
      }
      $('ou-text').focus();
    }
    if (tab === 'urls') $('url-text').focus();
    if (tab === 'codes') $('code-text').focus();
    updateCountChip();
  }

  function applySearchResults(res, seq, more) {
    if (seq !== searchSeq) return;
    origin = res.origin || origin;
    showingFavorites = false;
    showingRecent = false;
    syncIdleToggle();
    results = res.results || [];
    selected = results.length ? new Set([results[0].id]) : selected;
    if (!results.length) selected = new Set();
    selectAnchor = results[0]?.id ?? null;
    searching = !!more;
    renderResults();
    if (res.emptyHint) setStatus(res.emptyHint);
    else if (more) setStatus('Looking up more…');
    else setStatus('');
  }

  async function runSearch(query) {
    if (!query) {
      searchSeq += 1;
      showFavorites();
      return;
    }
    const seq = ++searchSeq;
    showingFavorites = false;
    showingRecent = false;
    syncIdleToggle();
    searching = true;
    if (!results.length) renderResults();
    setStatus('Searching CourseLink…');
    const pending = (async () => {
      try {
        const onPartial = (partial) => applySearchResults(partial, seq, partial.more);
        const res = (typeof bmlNavSearch === 'function')
          ? await bmlNavSearch(query, location.href, onPartial)
          : await send({ type: 'BML_NAV_SEARCH', query, hintUrl: location.href });
        applySearchResults(res, seq, false);
      } catch (e) {
        if (seq !== searchSeq) return;
        results = [];
        selected = new Set();
        searching = false;
        showingFavorites = false;
        showingRecent = false;
        renderResults();
        setStatus(e.message || String(e), true);
      }
    })();
    searchWait = pending;
    await pending;
    if (searchWait === pending) searchWait = null;
  }

  function codeLines(text) {
    const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    return lines;
  }

  async function convertCodesToOus() {
    const lines = codeLines($('code-text').value);
    if (!lines.some(line => line.trim())) {
      $('code-ous').value = '';
      setStatus('Paste course codes or URLs first.', true);
      return [];
    }
    const semester = $('code-sem').value === 'ANY' ? '' : $('code-sem').value;
    const btn = $('code-convert');
    btn.disabled = true;
    $('code-ous').value = '';
    setStatus('Looking up OUs…');
    try {
      const onProgress = (done, total) => setStatus('Looking up OUs… ' + done + '/' + total);
      const res = (typeof bmlNavResolveCodes === 'function')
        ? await bmlNavResolveCodes(lines, semester, location.href, onProgress)
        : await send({ type: 'BML_NAV_CODES', lines, semester, hintUrl: location.href });
      origin = res.origin || origin;
      const mapped = res.results || [];
      const out = mapped.map(row => {
        if (!row || row.status === 'empty') return '';
        if (row.ou) return row.ou;
        return 'not found';
      });
      $('code-ous').value = out.join('\n');
      const found = mapped.filter(row => row && row.ou).length;
      const missing = mapped.filter(row => row && row.status !== 'empty' && !row.ou).length;
      const semLabel = semester || 'latest semester';
      if (!found) setStatus('No OUs found for ' + semLabel + '.', true);
      else if (missing) setStatus(found + ' OU' + (found === 1 ? '' : 's') + ' found, ' + missing + ' not found', true);
      else setStatus(found + ' OU' + (found === 1 ? '' : 's') + ' ready to copy');
      return mapped.filter(row => row && row.ou).map(row => row.ou);
    } catch (e) {
      setStatus(e.message || String(e), true);
      return [];
    } finally {
      btn.disabled = false;
    }
  }

  async function resolveBatchOus() {
    const lines = $('ou-text').value.split(/\r?\n/);
    setStatus('Resolving OUs…');
    try {
      const res = await send({ type: 'BML_NAV_RESOLVE', lines, hintUrl: location.href });
      origin = res.origin || origin;
      const list = $('ou-preview');
      list.innerHTML = '';
      const found = res.results || [];
      lastResolvedOus = found.filter(c => c && c.id);
      if (!found.length) {
        list.innerHTML = '<div class="item" style="cursor:default"><div class="meta">No OU numbers found in that list.</div></div>';
        setStatus('No OU numbers found in that list.', true);
        return [];
      }
      for (const course of found) {
        const row = document.createElement('div');
        row.className = 'item';
        row.style.cursor = 'default';
        row.innerHTML = '<div><div class="nm"></div><div class="meta"></div></div><div class="ou"></div>';
        row.querySelector('.nm').textContent = course.name || course.code || ('OU ' + course.id);
        row.querySelector('.meta').textContent = course.missing ? 'Could not load course details' : (course.code || '');
        row.querySelector('.ou').textContent = course.id;
        list.appendChild(row);
      }
      setStatus(found.length + ' OU' + (found.length === 1 ? '' : 's') + ' ready');
      return found.map(c => c.id);
    } catch (e) {
      setStatus(e.message || String(e), true);
      return [];
    }
  }

  function normalizeUrl(line) {
    const s = String(line || '').trim();
    if (!s) return '';
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) return s;
    return 'https://' + s;
  }

  async function openUrls(urls) {
    if (!urls.length) {
      setStatus('Nothing selected to open.', true);
      return;
    }
    const reuseCurrent = (tab === 'find' || tab === 'ous') && prefs.newTab === false;
    setStatus(reuseCurrent && urls.length === 1
      ? 'Opening in this tab…'
      : 'Opening ' + urls.length + ' tab' + (urls.length === 1 ? '' : 's') + '…');
    try {
      const res = await send({
        type: 'BML_NAV_OPEN',
        urls,
        replace: !!prefs.replace,
        newTab: !reuseCurrent,
        origin
      });
      setStatus('Opened ' + res.opened + ' tab' + (res.opened === 1 ? '' : 's'));
      if (!prefs.keepOpen) closeNav();
      return true;
    } catch (e) {
      setStatus(e.message || String(e), true);
      return false;
    }
  }

  async function openSelected() {
    if (tab === 'urls') {
      const urls = $('url-text').value.split(/\r?\n/).map(normalizeUrl).filter(Boolean);
      await openUrls(urls);
      return;
    }
    let ous = [];
    if (tab === 'ous') {
      ous = await resolveBatchOus();
    } else if (tab === 'codes') {
      if (!$('code-ous').value.trim() && $('code-text').value.trim()) await convertCodesToOus();
      ous = $('code-ous').value.split(/\r?\n/).map(s => s.trim()).filter(s => /^\d+$/.test(s));
    } else {
      ous = [...selected];
      if (!ous.length && results.length) ous = [results[0].id];
    }
    const dests = selectedDestIds();
    const urls = [];
    for (const ou of ous) {
      for (const dest of dests) urls.push(destUrl(ou, dest));
    }
    const opened = await openUrls(urls);
    if (opened && (tab === 'find' || tab === 'ous')) rememberRecent(coursesForOpen(ous));
  }

  async function openFirstResult() {
    if (searchWait) await searchWait;
    if (!results.length) {
      setStatus('No course to open.', true);
      return;
    }
    selected = new Set([results[0].id]);
    renderResults();
    await openSelected();
  }

  function build() {
    host = document.createElement('div');
    host.id = 'bml-nav-root';
    shadow = host.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = CSS;
    shadow.appendChild(style);

    const ov = document.createElement('div');
    ov.id = 'ov';
    ov.innerHTML = `
      <div id="box" role="dialog" aria-modal="true" aria-labelledby="nav-title">
        <div class="hd">
          <div class="brand">
            <div class="mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="7"></circle>
                <path d="M20 20l-3.2-3.2"></path>
              </svg>
            </div>
            <div>
              <h1 id="nav-title">CourseLink Navigator</h1>
              <p>Find a course, convert codes, and open the pages you need.</p>
            </div>
          </div>
          <button class="x" id="close" type="button" title="Close" aria-label="Close">×</button>
        </div>
        <div id="stale">
          <p>CourseLink Navigator is out of date. Refresh this page to load the current extension.</p>
          <button class="btn primary" id="stale-refresh" type="button">Refresh page</button>
        </div>
        <div class="tabs">
          <button class="tab on" data-tab="find" type="button">Find courses</button>
          <button class="tab" data-tab="ous" type="button">Batch OUs</button>
          <button class="tab" data-tab="codes" type="button">Codes → OU</button>
          <button class="tab" data-tab="urls" type="button">Batch URLs</button>
        </div>
        <div class="body">
          <div class="pane on" data-pane="find">
            <div class="search-field">
              <span class="q-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="11" cy="11" r="7"></circle>
                  <path d="M20 20l-3.2-3.2"></path>
                </svg>
              </span>
              <input id="q" type="text" autocomplete="off" placeholder="Search code, name, nickname, or OU" aria-label="Search code, name, nickname, or OU">
              <button class="q-clear" id="q-clear" type="button" title="Clear search" aria-label="Clear search" hidden>×</button>
            </div>
            <div class="find-tools">
              <div class="idle-toggle" id="idle-toggle" role="group" aria-label="Show favorites or recent">
                <button type="button" data-idle="recent">Recent</button>
                <button type="button" data-idle="favorites">Favorites</button>
              </div>
              <span class="chip" id="count-chip"></span>
              <span class="spacer"></span>
              <button class="btn" id="sel-all" type="button">Select all</button>
              <button class="btn" id="sel-none" type="button">Clear</button>
            </div>
            <div class="results" id="results"></div>
          </div>
          <div class="pane" data-pane="ous">
            <div class="ous-heads">
              <label class="lbl" for="ou-text">OUs or CourseLink URLs</label>
              <div class="ous-head">
                <label class="lbl" for="ou-preview">Course names</label>
                <button class="btn" id="ou-resolve" type="button">Look up names</button>
              </div>
            </div>
            <div class="ous-grid">
              <textarea id="ou-text" placeholder="1098488&#10;https://courselink.uoguelph.ca/d2l/home/1098620"></textarea>
              <div class="results" id="ou-preview"></div>
            </div>
          </div>
          <div class="pane" data-pane="urls">
            <label class="lbl" for="url-text">Paste URLs, one per line</label>
            <textarea id="url-text" placeholder="https://courselink.uoguelph.ca/d2l/home/1098488"></textarea>
            <div class="hint">https:// is added automatically when missing.</div>
          </div>
          <div class="pane" data-pane="codes">
            <div class="codes-tools">
              <div class="sem">
                <label class="lbl" for="code-sem">Semester</label>
                <select id="code-sem"></select>
              </div>
              <button class="btn primary" id="code-convert" type="button">Convert</button>
              <button class="btn" id="code-copy" type="button">Copy OUs</button>
            </div>
            <div class="codes-grid">
              <div class="codes-col">
                <label class="lbl" for="code-text">Course codes or URLs</label>
                <textarea id="code-text" placeholder="ACCT*1220 DE01&#10;1003007-02&#10;https://courselink.uoguelph.ca/d2l/home/1098488"></textarea>
              </div>
              <div class="codes-col">
                <label class="lbl" for="code-ous">OUs</label>
                <textarea id="code-ous" readonly placeholder="OUs appear here, one per line"></textarea>
              </div>
            </div>
          </div>
        </div>
        <div class="dest" id="dest-wrap">
          <label class="lbl" for="dest">Destination page</label>
          <button class="dest-btn" id="dest" type="button" aria-haspopup="listbox" aria-expanded="false">Homepage</button>
          <div class="dest-menu" id="dest-menu" role="listbox" aria-label="Destination page"></div>
        </div>
        <div class="opts" id="opts">
          <label><input id="replace" type="checkbox"> Replace CourseLink tabs</label>
          <label><input id="keep" type="checkbox"> Keep navigator open</label>
          <label id="newtab-wrap"><input id="newtab" type="checkbox"> Open in a new tab</label>
        </div>
        <div class="ft">
          <div class="left">
            <button class="btn" id="close-cl" type="button">Close CL tabs</button>
          </div>
          <div class="status" id="status" role="status" aria-live="polite"></div>
          <div class="right">
            <button class="btn" id="cancel" type="button">Close</button>
            <button class="btn primary" id="open" type="button">Open selected</button>
          </div>
        </div>
      </div>
    `;
    shadow.appendChild(ov);
    document.documentElement.appendChild(host);
    applyTheme();

    ov.addEventListener('mousedown', (e) => {
      if (e.target === ov) closeNav();
      else if (!$('dest-wrap').contains(e.target)) closeDestMenu();
    });
    $('close').addEventListener('click', closeNav);
    $('cancel').addEventListener('click', closeNav);
    $('stale-refresh').addEventListener('click', () => location.reload());
    shadow.querySelectorAll('.tab').forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });
    $('q-clear').addEventListener('click', () => clearSearch());
    $('q').addEventListener('input', () => {
      syncSearchClear();
      clearTimeout(searchTimer);
      const typed = $('q').value.trim();
      if (!typed) {
        showIdleList();
        return;
      }
      syncIdleToggle();
      if (typeof bmlNavInstantResults === 'function') {
        const instant = bmlNavInstantResults(typed, location.href);
        if (instant) {
          showingFavorites = false;
          showingRecent = false;
          results = instant.results || [];
          selected = results.length ? new Set([results[0].id]) : new Set();
          selectAnchor = results[0]?.id ?? null;
          searching = !instant.complete;
          renderResults();
          setStatus(instant.complete ? '' : 'Updating…');
        } else {
          results = [];
          selected = new Set();
          searching = true;
          renderResults();
        }
      }
      searchTimer = setTimeout(() => runSearch(typed), 180);
    });
    $('q').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); openFirstResult(); }
    });
    $('dest').addEventListener('click', () => {
      const wrap = $('dest-wrap');
      const openMenu = !wrap.classList.contains('open');
      wrap.classList.toggle('open', openMenu);
      $('dest').setAttribute('aria-expanded', openMenu ? 'true' : 'false');
    });
    $('ou-text').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openSelected(); }
    });
    $('url-text').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openSelected(); }
    });
    $('idle-toggle').addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-idle]');
      if (!btn) return;
      prefs.idleList = btn.dataset.idle === 'favorites' ? 'favorites' : 'recent';
      prefs.idleListRev = 2;
      savePrefs();
      if (!$('q').value.trim()) showIdleList();
      else syncIdleToggle();
    });
    $('sel-all').addEventListener('click', () => {
      selected = new Set(results.map(c => c.id));
      selectAnchor = results[0]?.id ?? null;
      renderResults();
    });
    $('sel-none').addEventListener('click', () => {
      selected = new Set();
      renderResults();
    });
    $('ou-resolve').addEventListener('click', () => resolveBatchOus());
    $('code-sem').addEventListener('change', () => {
      prefs.semester = $('code-sem').value;
      savePrefs();
    });
    $('code-convert').addEventListener('click', () => convertCodesToOus());
    $('code-copy').addEventListener('click', async () => {
      const text = $('code-ous').value;
      if (!text.trim()) {
        setStatus('Convert codes first, then copy the OUs.', true);
        return;
      }
      const lines = text.split(/\r?\n/).filter(Boolean).length;
      const copiedLabel = 'Copied ' + lines + ' OU line' + (lines === 1 ? '' : 's');
      try {
        await navigator.clipboard.writeText(text);
        setStatus(copiedLabel);
        return;
      } catch (_) {}
      const box = $('code-ous');
      box.focus();
      box.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch (_) {}
      setStatus(copied ? copiedLabel : 'OU column selected. Press Ctrl+C to copy.', !copied);
    });
    $('code-text').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); convertCodesToOus(); }
    });
    const syncCodeScroll = (from, to) => {
      if (to.scrollTop !== from.scrollTop) to.scrollTop = from.scrollTop;
    };
    $('code-text').addEventListener('scroll', () => syncCodeScroll($('code-text'), $('code-ous')));
    $('code-ous').addEventListener('scroll', () => syncCodeScroll($('code-ous'), $('code-text')));
    $('code-ous').addEventListener('focus', () => $('code-ous').select());
    $('open').addEventListener('click', () => openSelected());
    $('replace').addEventListener('change', () => {
      prefs.replace = $('replace').checked;
      savePrefs();
    });
    $('keep').addEventListener('change', () => {
      prefs.keepOpen = $('keep').checked;
      savePrefs();
    });
    $('newtab').addEventListener('change', () => {
      prefs.newTab = $('newtab').checked;
      savePrefs();
    });
    $('close-cl').addEventListener('click', async () => {
      try {
        const res = await send({ type: 'BML_NAV_CLOSE_CL', origin });
        setStatus(res.closed ? ('Closed ' + res.closed + ' CourseLink tab' + (res.closed === 1 ? '' : 's')) : 'No extra CourseLink tabs to close');
      } catch (e) {
        setStatus(e.message || String(e), true);
      }
    });
  }

  function navAlive() {
    try { return Boolean(chrome.runtime && chrome.runtime.id); }
    catch (_) { return false; }
  }

  function showNavStale() {
    if (!host) build();
    try { applyTheme(); } catch (_) {}
    $('box')?.classList.add('stale');
    shadow.getElementById('ov').classList.add('open');
    open = true;
  }

  async function openNav() {
    if (!navAlive()) {
      showNavStale();
      return;
    }
    if (!host) build();
    await loadPrefs();
    applyTheme();
    renderDestinations();
    fillSemesterSelect();
    $('replace').checked = !!prefs.replace;
    $('keep').checked = prefs.keepOpen !== false;
    $('newtab').checked = prefs.newTab !== false;
    shadow.getElementById('ov').classList.add('open');
    open = true;
    setTab(tab);
    await loadFavorites();
    await loadRecent();
    syncIdleToggle();
    if (tab === 'find') runSearch($('q').value.trim());
    const whoami = (typeof bmlNavWhoami === 'function')
      ? bmlNavWhoami(location.href)
      : send({ type: 'BML_NAV_WHOAMI', hintUrl: location.href });
    whoami.then(async res => {
      origin = res.origin || origin;
      if (res.id && String(res.id) !== navUserId) {
        const previousId = navUserId;
        const previous = favorites.slice();
        navUserId = String(res.id);
        await loadFavorites();
        await loadRecent();
        if (!favorites.length && previous.length && previousId === 'local') {
          favorites = previous;
          saveFavorites();
        }
        if (tab === 'find' && !$('q').value.trim()) showIdleList();
      }
      if (res.name && !searching) setStatus('Signed in as ' + res.name + (res.version ? ' · LP ' + res.version : ''));
    }).catch(() => {});
  }

  function closeNav() {
    if (!shadow) return;
    closeDestMenu();
    shadow.getElementById('ov').classList.remove('open');
    open = false;
  }

  function toggleNav() {
    if (open) closeNav();
    else openNav();
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      if ($('dest-wrap')?.classList.contains('open')) closeDestMenu();
      else closeNav();
      return;
    }
    if (e.ctrlKey && e.shiftKey && e.altKey && (e.code === 'KeyF' || e.key === 'f' || e.key === 'F')) {
      e.preventDefault();
      e.stopPropagation();
      toggleNav();
    }
  }, true);

  document.addEventListener('bml-open-course-nav', () => openNav());

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg?.type === 'BML_OPEN_COURSE_NAV') {
      if (msg.toggle) toggleNav();
      else openNav();
    }
    if (msg?.type === 'BML_THEME_UPDATED' || msg?.type === 'BML_PERF_UPDATED') applyTheme();
  });

  window.addEventListener('message', (e) => {
    if (e.data?.type !== 'BML_SHOW_STALE_PROMPT') return;
    if (navAlive()) return;
    if (document.getElementById('bml-root')) return;
    showNavStale();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && (changes.bml_theme || changes.bml_accent_overrides || changes.bml_perf)) applyTheme();
  });

  let navStalePort = null;
  let navStaleTimer = null;
  function markNavStale() {
    if (navStaleTimer) {
      clearInterval(navStaleTimer);
      navStaleTimer = null;
    }
    try { navStalePort?.disconnect(); } catch (_) {}
    navStalePort = null;
    if (open) showNavStale();
  }
  function watchNavAlive() {
    const connect = () => {
      if (!navAlive()) {
        markNavStale();
        return;
      }
      try {
        navStalePort = chrome.runtime.connect({ name: 'bml-alive' });
        navStalePort.onDisconnect.addListener(() => {
          navStalePort = null;
          setTimeout(() => {
            if (!navAlive()) markNavStale();
            else connect();
          }, 800);
        });
      } catch (_) {
        markNavStale();
      }
    };
    connect();
    navStaleTimer = setInterval(() => {
      if (!navAlive()) markNavStale();
    }, 2000);
  }
  watchNavAlive();
})();
