// course-nav.js - CourseLink Navigator overlay (admin live search + batch open)
(function () {
  if (window.__bmlCourseNavLoaded) return;
  window.__bmlCourseNavLoaded = true;

  const PREFS_KEY = 'bml_nav_prefs';
  const FAV_KEY = 'bml_nav_favorites';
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
#ov{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;padding:24px;padding-right:calc(var(--bml-sidebar-offset,0px) + 24px);background:rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .18s;backdrop-filter:var(--bml-modal-filter,none)}
#ov.open{opacity:1;pointer-events:all}
#box{width:min(760px,100%);max-height:min(88vh,820px);display:flex;flex-direction:column;background:var(--modal-bg,var(--panel,#121a2b));border:1px solid var(--border,#2a3854);border-radius:var(--radius,12px);box-shadow:var(--shadow,0 18px 50px rgba(0,0,0,.45));overflow:hidden;color:var(--text,#e8eef8);transform:translateY(8px) scale(.985);transition:transform .2s}
#ov.open #box{transform:none}
.hd{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:16px 18px 12px;border-bottom:1px solid var(--border-subtle,#243049)}
.hd h1{margin:0;font-size:16px;font-weight:700;letter-spacing:-.02em;color:var(--title-color,var(--heading,#eef2f8));-webkit-text-fill-color:var(--title-fill,var(--title-color,var(--heading,#eef2f8)));background-color:transparent;background-image:var(--title-bg,none);background-repeat:no-repeat;-webkit-background-clip:var(--title-clip,border-box);background-clip:var(--title-clip,border-box)}
.hd p{margin:4px 0 0;font-size:11px;color:var(--text-muted,#8b97b0);-webkit-text-fill-color:var(--text-muted,#8b97b0)}
.x{border:0;background:transparent;color:var(--text-muted,#8b97b0);font-size:20px;line-height:1;cursor:pointer;padding:2px 6px;border-radius:6px}
.x:hover{background:var(--hover,#1b2740);color:var(--heading,#fff)}
.tabs{display:flex;gap:6px;padding:10px 18px 0;border-bottom:1px solid var(--border,#2a3854)}
.tab{flex:1;padding:8px 10px;border-radius:8px 8px 0 0;border:1px solid transparent;border-bottom:0;background:transparent;color:var(--text-muted,#8b97b0);font-weight:600;font-size:12px;cursor:pointer;margin-bottom:-1px}
.tab.on{background:var(--raised,#182338);border-color:var(--border,#2a3854);border-bottom:1px solid var(--raised,#182338);color:var(--accent-bright,var(--accent,#4fd1c5))}
.body{padding:12px 18px 8px;overflow:auto;flex:1;min-height:0;scrollbar-width:thin;scrollbar-color:var(--accent,#4fd1c5) transparent}
.body::-webkit-scrollbar,.results::-webkit-scrollbar,textarea::-webkit-scrollbar{width:6px;height:6px}
.body::-webkit-scrollbar-thumb,.results::-webkit-scrollbar-thumb,textarea::-webkit-scrollbar-thumb{background:var(--accent,#4fd1c5);border-radius:999px}
.body::-webkit-scrollbar-track,.results::-webkit-scrollbar-track,textarea::-webkit-scrollbar-track{background:transparent}
.pane{display:none;height:318px;flex-direction:column;min-height:318px}
.pane.on{display:flex}
label.lbl{display:block;font-size:11px;font-weight:600;color:var(--text-muted,#8b97b0);margin:0 0 6px}
input[type=text],textarea,select,.dest-btn{width:100%;border:1px solid var(--border,#2a3854);background:var(--input,#0e1626);color:var(--text,#e8eef8);border-radius:8px;padding:9px 11px;font-size:13px;outline:none}
input[type=text]:focus,textarea:focus,select:focus,.dest-btn:focus,.dest.open .dest-btn{border-color:var(--accent,#4fd1c5);box-shadow:0 0 0 3px var(--accent-soft,rgba(79,209,197,.18))}
textarea{flex:1;min-height:0;resize:none;font-family:Consolas,ui-monospace,monospace;font-size:12px}
select,.dest-btn{appearance:none;background-image:linear-gradient(45deg,transparent 50%,var(--accent,#4fd1c5) 50%),linear-gradient(135deg,var(--accent,#4fd1c5) 50%,transparent 50%);background-position:calc(100% - 16px) 50%,calc(100% - 11px) 50%;background-size:5px 5px,5px 5px;background-repeat:no-repeat;padding-right:28px;text-align:left;cursor:pointer}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.hint{font-size:11px;color:var(--text-faint,var(--text-muted,#8b97b0));margin:6px 0 10px}
.results{border:1px solid var(--border,#2a3854);border-radius:8px;background:var(--well,var(--raised,#182338));flex:1;min-height:0;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--accent,#4fd1c5) transparent}
.load{display:flex;align-items:center;justify-content:center;gap:10px;padding:28px 12px;color:var(--text-muted,#8b97b0);font-size:12px}
.spin{width:18px;height:18px;border:2px solid var(--border,#2a3854);border-top-color:var(--accent,#4fd1c5);border-radius:50%;animation:bmlspin .7s linear infinite}
@keyframes bmlspin{to{transform:rotate(360deg)}}
.item{display:flex;gap:10px;align-items:flex-start;padding:8px 10px;border-bottom:1px solid var(--border-subtle,#243049);cursor:pointer}
.item:last-child{border-bottom:0}
.item:hover,.item.sel{background:var(--accent-softer,rgba(79,209,197,.08))}
.item input{margin-top:3px}
.item .nm{font-weight:650;color:var(--heading,#eef2f8)}
.item .meta{font-size:11px;color:var(--text-muted,#8b97b0);margin-top:2px}
.item .ou{margin-left:auto;font-family:Consolas,ui-monospace,monospace;font-size:11px;color:var(--accent,#4fd1c5);white-space:nowrap}
.pin{border:0;background:transparent;color:var(--text-muted,#8b97b0);font-size:15px;line-height:1;cursor:pointer;padding:2px 4px;border-radius:6px}
.pin:hover,.pin.on{color:var(--accent,#4fd1c5)}
.dest{margin-top:12px;position:relative}
.dest.hold{visibility:hidden}
.dest-menu{display:none;position:absolute;left:0;right:0;bottom:calc(100% + 6px);z-index:5;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:10px;border:1px solid var(--border,#2a3854);border-radius:10px;background:var(--modal-bg,var(--panel,#121a2b));box-shadow:var(--shadow,0 18px 50px rgba(0,0,0,.45))}
.dest.open .dest-menu{display:grid}
.dest-col h3{margin:0 0 6px;font-size:11px;font-weight:700;letter-spacing:.02em;color:var(--text-muted,#8b97b0)}
.dest-opt{display:block;width:100%;border:0;background:transparent;color:var(--text,#e8eef8);text-align:left;padding:6px 8px;border-radius:6px;font-size:12px;cursor:pointer}
.dest-opt:hover,.dest-opt:focus{background:var(--hover,#1b2740);color:var(--heading,#fff);outline:none}
.dest-opt.on{background:var(--accent-softer,rgba(79,209,197,.12));color:var(--accent-bright,var(--accent,#4fd1c5));font-weight:700}
.opts{display:flex;flex-wrap:wrap;gap:12px 16px;margin-top:12px;align-items:center}
.opts label{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--text-2,var(--text,#e8eef8));cursor:pointer}
input[type=checkbox]{accent-color:var(--accent,#4fd1c5)}
.ft{display:flex;gap:8px;justify-content:space-between;align-items:center;padding:12px 18px 16px;border-top:1px solid var(--border-subtle,#243049)}
.ft .left,.ft .right{display:flex;gap:8px;flex-wrap:wrap}
button.btn{padding:8px 14px;border-radius:var(--radius-pill,8px);font-size:12px;font-weight:700;cursor:pointer;border:1px solid var(--border,#2a3854);background:var(--raised,#182338);color:var(--text-label,var(--text,#e8eef8))}
button.btn:hover{border-color:var(--accent,#4fd1c5);color:var(--accent,#4fd1c5)}
button.primary{border:0;background:var(--btn-primary-bg,linear-gradient(135deg,#2bb8ad,#3d8bfd));color:var(--on-accent,#fff)}
button.primary:hover{filter:brightness(1.06);color:var(--on-accent,#fff)}
button:disabled{opacity:.5;cursor:default}
.status{font-size:11px;color:var(--text-muted,#8b97b0);min-height:16px;padding:0 18px 10px}
.status.err{color:#ff8b8b}
`;

  let host = null;
  let shadow = null;
  let open = false;
  let tab = 'find';
  let prefs = { dest: ['home'], replace: false, keepOpen: true };
  let results = [];
  let selected = new Set();
  let origin = 'https://courselink.uoguelph.ca';
  let searchTimer = null;
  let searchSeq = 0;
  let searchWait = null;
  let destId = 'home';
  let searching = false;
  let favorites = [];
  let navUserId = 'local';
  let showingFavorites = false;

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
        prefs = { dest: ['home'], replace: false, keepOpen: true, ...(r[PREFS_KEY] || {}) };
        if (!Array.isArray(prefs.dest) || !prefs.dest.length) prefs.dest = ['home'];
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

  function showFavorites() {
    showingFavorites = true;
    searching = false;
    results = favorites.slice();
    selected = new Set();
    renderResults();
    setStatus(favorites.length ? (favorites.length + ' favorite' + (favorites.length === 1 ? '' : 's')) : 'Pin courses to keep them here');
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
    el.classList.toggle('err', !!isErr);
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

  function renderResults() {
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
      empty.querySelector('.meta').textContent = showingFavorites
        ? 'No favorites yet. Search for a course, then click the star to pin it here.'
        : 'No matches yet. Try a code, name, nickname, or OU.';
      box.appendChild(empty);
      return;
    }
    for (const course of results) {
      const row = document.createElement('div');
      row.className = 'item' + (selected.has(course.id) ? ' sel' : '');
      const label = document.createElement('label');
      label.style.cssText = 'display:flex;gap:10px;align-items:flex-start;flex:1;min-width:0;cursor:pointer';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = selected.has(course.id);
      cb.addEventListener('change', () => {
        if (cb.checked) selected.add(course.id);
        else selected.delete(course.id);
        row.classList.toggle('sel', cb.checked);
      });
      const info = document.createElement('div');
      const title = course.code || course.name || ('OU ' + course.id);
      info.innerHTML = '<div class="nm"></div><div class="meta"></div>';
      info.querySelector('.nm').textContent = title;
      const bits = [];
      if (course.code && course.name && course.name !== course.code) bits.push(course.name);
      if (course.alias) bits.push('aka ' + course.alias);
      if (course.semester) bits.push(course.semester);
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
      row.addEventListener('dblclick', () => {
        selected = new Set([course.id]);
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

  function setTab(next) {
    tab = next;
    shadow.querySelectorAll('.tab').forEach(el => el.classList.toggle('on', el.dataset.tab === tab));
    shadow.querySelectorAll('.pane').forEach(el => el.classList.toggle('on', el.dataset.pane === tab));
    const destWrap = $('dest-wrap');
    if (destWrap) destWrap.classList.toggle('hold', tab === 'urls');
    closeDestMenu();
    if (tab === 'find') $('q').focus();
    if (tab === 'ous') $('ou-text').focus();
    if (tab === 'urls') $('url-text').focus();
  }

  function applySearchResults(res, seq, more) {
    if (seq !== searchSeq) return;
    origin = res.origin || origin;
    showingFavorites = false;
    results = res.results || [];
    selected = results.length ? new Set([results[0].id]) : selected;
    if (!results.length) selected = new Set();
    searching = !!more;
    renderResults();
    const who = res.version ? ('LP ' + res.version) : '';
    const label = res.emptyHint || (results.length + ' course' + (results.length === 1 ? '' : 's'));
    setStatus(label + (more ? ' · looking up more…' : '') + (who ? ' · ' + who : ''));
  }

  async function runSearch(query) {
    if (!query) {
      searchSeq += 1;
      showFavorites();
      return;
    }
    const seq = ++searchSeq;
    showingFavorites = false;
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
        renderResults();
        setStatus(e.message || String(e), true);
      }
    })();
    searchWait = pending;
    await pending;
    if (searchWait === pending) searchWait = null;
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
      if (!found.length) {
        setStatus('No OU numbers found in that list.', true);
        return [];
      }
      for (const course of found) {
        const row = document.createElement('div');
        row.className = 'item';
        row.style.cursor = 'default';
        row.innerHTML = '<div><div class="nm"></div><div class="meta"></div></div><div class="ou"></div>';
        row.querySelector('.nm').textContent = course.code || course.name || ('OU ' + course.id);
        row.querySelector('.meta').textContent = course.missing ? 'Could not load course details' : (course.name || '');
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
    setStatus('Opening ' + urls.length + ' tab' + (urls.length === 1 ? '' : 's') + '…');
    try {
      const res = await send({
        type: 'BML_NAV_OPEN',
        urls,
        replace: !!prefs.replace,
        origin
      });
      setStatus('Opened ' + res.opened + ' tab' + (res.opened === 1 ? '' : 's'));
      if (!prefs.keepOpen) closeNav();
    } catch (e) {
      setStatus(e.message || String(e), true);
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
    } else {
      ous = [...selected];
      if (!ous.length && results.length) ous = [results[0].id];
    }
    const dests = selectedDestIds();
    const urls = [];
    for (const ou of ous) {
      for (const dest of dests) urls.push(destUrl(ou, dest));
    }
    await openUrls(urls);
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
          <div>
            <h1 id="nav-title">CourseLink Navigator</h1>
            <p>Live course search</p>
          </div>
          <button class="x" id="close" type="button" title="Close">×</button>
        </div>
        <div class="tabs">
          <button class="tab on" data-tab="find" type="button">Find courses</button>
          <button class="tab" data-tab="ous" type="button">Batch OUs</button>
          <button class="tab" data-tab="urls" type="button">Batch URLs</button>
        </div>
        <div class="body">
          <div class="pane on" data-pane="find">
            <label class="lbl" for="q">Search code, name, nickname, or OU</label>
            <input id="q" type="text" autocomplete="off" placeholder="PSYC*1000, PLUM Project, 1098488…">
            <div class="hint">Latest semester first. Enter opens the first result.</div>
            <div class="row" style="margin-bottom:8px">
              <button class="btn" id="sel-all" type="button">Select all</button>
              <button class="btn" id="sel-none" type="button">Clear</button>
            </div>
            <div class="results" id="results"></div>
          </div>
          <div class="pane" data-pane="ous">
            <label class="lbl" for="ou-text">Paste OUs or CourseLink URLs, one per line</label>
            <textarea id="ou-text" placeholder="1098488&#10;https://courselink.uoguelph.ca/d2l/home/1098620"></textarea>
            <div class="row" style="margin-top:8px">
              <button class="btn" id="ou-resolve" type="button">Look up names</button>
            </div>
            <div class="results" id="ou-preview" style="margin-top:8px"></div>
          </div>
          <div class="pane" data-pane="urls">
            <label class="lbl" for="url-text">Paste URLs, one per line</label>
            <textarea id="url-text" placeholder="https://courselink.uoguelph.ca/d2l/home/1098488"></textarea>
            <div class="hint">https:// is added automatically when missing.</div>
          </div>
          <div class="dest" id="dest-wrap">
            <label class="lbl" for="dest">Destination page</label>
            <button class="dest-btn" id="dest" type="button" aria-haspopup="listbox" aria-expanded="false">Homepage</button>
            <div class="dest-menu" id="dest-menu" role="listbox" aria-label="Destination page"></div>
          </div>
          <div class="opts">
            <label><input id="replace" type="checkbox"> Replace CourseLink tabs</label>
            <label><input id="keep" type="checkbox"> Keep navigator open</label>
          </div>
        </div>
        <div class="status" id="status"></div>
        <div class="ft">
          <div class="left">
            <button class="btn" id="close-cl" type="button">Close CL tabs</button>
          </div>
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
    shadow.querySelectorAll('.tab').forEach(btn => {
      btn.addEventListener('click', () => setTab(btn.dataset.tab));
    });
    $('q').addEventListener('input', () => {
      clearTimeout(searchTimer);
      const typed = $('q').value.trim();
      if (!typed) {
        showFavorites();
        return;
      }
      if (typeof bmlNavInstantResults === 'function') {
        const instant = bmlNavInstantResults(typed, location.href);
        if (instant) {
          showingFavorites = false;
          results = instant.results || [];
          selected = results.length ? new Set([results[0].id]) : new Set();
          searching = !instant.complete;
          renderResults();
          setStatus((results.length ? (results.length + ' course' + (results.length === 1 ? '' : 's')) : 'No matches yet') + (instant.complete ? '' : ' · updating…'));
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
    $('sel-all').addEventListener('click', () => {
      selected = new Set(results.map(c => c.id));
      renderResults();
    });
    $('sel-none').addEventListener('click', () => {
      selected = new Set();
      renderResults();
    });
    $('ou-resolve').addEventListener('click', () => resolveBatchOus());
    $('open').addEventListener('click', () => openSelected());
    $('replace').addEventListener('change', () => {
      prefs.replace = $('replace').checked;
      savePrefs();
    });
    $('keep').addEventListener('change', () => {
      prefs.keepOpen = $('keep').checked;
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

  async function openNav() {
    if (!host) build();
    await loadPrefs();
    applyTheme();
    renderDestinations();
    $('replace').checked = !!prefs.replace;
    $('keep').checked = prefs.keepOpen !== false;
    $('dest-wrap').classList.toggle('hold', tab === 'urls');
    shadow.getElementById('ov').classList.add('open');
    open = true;
    setTab(tab);
    await loadFavorites();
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
        if (!favorites.length && previous.length && previousId === 'local') {
          favorites = previous;
          saveFavorites();
        }
        if (tab === 'find' && !$('q').value.trim()) showFavorites();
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

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && (changes.bml_theme || changes.bml_accent_overrides || changes.bml_perf)) applyTheme();
  });
})();
