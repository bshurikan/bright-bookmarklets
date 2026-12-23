// options.js
const ROOTS_KEY  = 'bml_roots';
const GROUPS_KEY = 'bml_url_groups';
const DATA_KEY   = 'bml_data';

let roots = [];
let urlGroups = [];
let bmlData = null;
let bmlHotkeys = {}; // { "1": itemId, ... }
let activeHostname = '';
let activePort = '';
let selectedGroupEmoji = '📂';
let selectedBmlGroupEmoji = '📂';
let dragGroupId = null;
let dragItem = null; // { groupId, itemId }

const GROUP_EMOJIS = [
  '📂','📁','🗂','🗃','🏠','🌐','🎓','📚','📋','📌',
  '🎯','🚀','🛠','🔧','⚙️','🧩','💡','📊','📝','📄',
  '📅','🗓️','📧','💬','🔔','👥','👤','🧹','🗑️','🔒',
  '🔓','🔑','🛡️','📥','📤','📦','🔗','🧭','🗺️','🔁',
  '⚡','🔍','🧪','💾','🖥️','🎥','⭐','🔥','✅','🏷',
];

const ITEM_EMOJIS = [
  '🔗','🔍','⚡','🔄','🚀','🛠','📋','📌','🏷','🔧','🌐','📂',
  '📁','🗂','🗃','🧩','🎯','💡','⚙️','🖥️','📡','🔑','🔐','🔒',
  '🔓','🛡️','🧪','📊','🎛','📝','📄','🔔','💾','🧭','🗺️','🏠',
  '🔁','🌀','🧹','🗑️','📧','💬','🔢','📅','🗓️','📥','📤','📦',
  '📚','🎓','👥','👤','✅','❌','⚠️','✏️','🎥','🎙️','⭐','🔥',
];

let bmlEditMode = null; // { groupId, itemId|null }

const TYPE_META = {
  path:       { label: 'Path navigation',   icon: '🔗', placeholder: '/system/console/bundles' },
  query:      { label: 'Query injector',     icon: '🔍', placeholder: 'nocache=true' },
  script:     { label: 'JS snippet',         icon: '⚡', placeholder: 'javascript:(function(){...})()' },
  replace:    { label: 'URL find & replace', icon: '🔄', placeholder: '' },
  switchroot: { label: 'Switch root',        icon: '🌍', placeholder: 'dev.myco.com or https://dev.myco.com' },
};

const TYPE_LABELS = {
  path: 'Path', query: 'Query', script: 'JS', replace: 'Replace', switchroot: 'Switch',
};

const BG_COLORS = [
  '#1a2a1a','#1a1a2a','#2a1a2a','#2a2a1a','#2a1a1a','#1a2a2a',
  '#251a30','#301a1a','#1a2530','#1a301a',
];

/* ══════════════════════════════════════════════════
   HELPERS
   ══════════════════════════════════════════════════ */

function uid() { return Math.random().toString(36).slice(2, 9); }

function normalise(raw) {
  let s = raw.trim().toLowerCase();
  s = s.replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  return s;
}

function matchesRoot(pattern, hostname, port) {
  const hp = port && port !== '80' && port !== '443' ? `${hostname}:${port}` : hostname;
  if (pattern.startsWith('*.')) {
    const suffix = pattern.slice(1);
    return hostname.endsWith(suffix) || hostname === pattern.slice(2);
  }
  if (pattern.endsWith('.*')) return hostname.startsWith(pattern.slice(0, -1));
  return pattern === hostname || pattern === hp;
}

function isMatch(pattern) {
  return activeHostname && matchesRoot(pattern, activeHostname, activePort);
}

function iconFor(p) {
  if (/^\d+\.\d+\.\d+/.test(p)) return '🖥';
  if (p.startsWith('localhost') || p.startsWith('127.')) return '🏠';
  if (p.startsWith('*.')) return '🌐';
  return '🔗';
}

/* ══════════════════════════════════════════════════
   TAB SWITCHING
   ══════════════════════════════════════════════════ */

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
  });
});

/* ══════════════════════════════════════════════════
   GLOBAL ROOTS
   ══════════════════════════════════════════════════ */

function renderRoots() {
  const body  = document.getElementById('roots-body');
  const empty = document.getElementById('roots-empty');
  body.querySelectorAll('.root-row').forEach(el => el.remove());
  if (roots.length === 0) { empty.style.display = ''; return; }
  empty.style.display = 'none';
  for (const pattern of roots) {
    const match = isMatch(pattern);
    const row = document.createElement('div');
    row.className = 'root-row' + (match ? ' is-match' : '');
    row.innerHTML = `
      <span class="root-icon">${iconFor(pattern)}</span>
      <span class="root-pattern">${pattern}</span>
      <span class="root-match-pill">✓ active now</span>
      <button class="root-del" title="Remove">×</button>
      <button class="root-add-group" title="Add to group">📂</button>
    `;
    row.querySelector('.root-del').addEventListener('click', () => removeRoot(pattern));
    const addGroupBtn = row.querySelector('.root-add-group');
    addGroupBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      // Close any other open dropdowns
      document.querySelectorAll('.root-group-dropdown.open').forEach(d => d.classList.remove('open'));
      // Remove old dropdown and rebuild fresh each time
      const old = addGroupBtn.querySelector('.root-group-dropdown');
      if (old) { old.remove(); }
      const dropdown = document.createElement('div');
      dropdown.className = 'root-group-dropdown open';
      if (urlGroups.length === 0) {
        const msg = document.createElement('div');
        msg.className = 'root-group-dropdown-empty';
        msg.textContent = 'No URL groups yet';
        dropdown.appendChild(msg);
      } else {
        for (const g of urlGroups) {
          const inGroup = g.roots.includes(pattern);
          const item = document.createElement('button');
          item.className = 'root-group-dropdown-item' + (inGroup ? ' in-group' : '');
          item.textContent = `${g.emoji || '📂'} ${g.name}${inGroup ? ' ✓' : ''}`;
          item.addEventListener('click', (ev) => {
            ev.stopPropagation();
            if (!inGroup) {
              g.roots.push(pattern);
              saveUrlGroups(); renderRoots(); renderUrlGroups();
              toast('✓ Added to ' + g.name, 'ok');
            } else {
              g.roots = g.roots.filter(r => r !== pattern);
              saveUrlGroups(); renderRoots(); renderUrlGroups();
              toast('Removed from ' + g.name, 'ok');
            }
          });
          dropdown.appendChild(item);
        }
      }
      addGroupBtn.appendChild(dropdown);
    });
    body.appendChild(row);
  }
}

function addRoot(raw) {
  const p = normalise(raw);
  if (!p) return;
  if (roots.includes(p)) { toast('Already in the list', 'err'); return; }
  roots.push(p);
  saveRoots(); renderRoots();
  toast('✓ Added ' + p, 'ok');
}

function removeRoot(p) {
  roots = roots.filter(r => r !== p);
  saveRoots(); renderRoots();
}

function saveRoots() {
  chrome.storage.sync.set({ [ROOTS_KEY]: roots });
  broadcastRootsUpdate();
}

/* ══════════════════════════════════════════════════
   URL GROUPS
   ══════════════════════════════════════════════════ */

function renderUrlGroups() {
  const container = document.getElementById('url-groups-container');
  const empty = document.getElementById('url-groups-empty');
  container.querySelectorAll('.url-group-card').forEach(el => el.remove());
  if (urlGroups.length === 0) { empty.style.display = ''; return; }
  empty.style.display = 'none';
  for (const group of urlGroups) container.appendChild(buildUrlGroupCard(group));
}

function buildUrlGroupCard(group) {
  const card = document.createElement('div');
  card.className = 'url-group-card' + (group.collapsed ? ' collapsed' : '');
  if (group.roots.some(p => isMatch(p))) card.classList.add('has-match');

  const header = document.createElement('div');
  header.className = 'url-group-header';
  header.innerHTML = `
    <span class="url-group-chevron">▾</span>
    <span class="url-group-emoji">${group.emoji || '📂'}</span>
    <span class="url-group-name">${group.name}</span>
    <span class="url-group-count">${group.roots.length}</span>
    <span class="url-group-match-dot" title="Active on current tab"></span>
    <div class="url-group-actions">
      <button class="icon-btn edit-group-btn" title="Rename">✏️</button>
      <button class="icon-btn danger delete-group-btn" title="Delete group">🗑</button>
    </div>
  `;
  header.addEventListener('click', (e) => {
    if (e.target.closest('.url-group-actions')) return;
    group.collapsed = !group.collapsed; saveUrlGroups(); renderUrlGroups();
  });
  header.querySelector('.edit-group-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const n = prompt('Rename group:', group.name);
    if (n && n.trim()) { group.name = n.trim(); saveUrlGroups(); renderUrlGroups(); renderBmlGroups(); toast('✓ Renamed', 'ok'); }
  });
  header.querySelector('.delete-group-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!confirm(`Delete URL group "${group.name}" and all its roots?`)) return;
    if (bmlData) { for (const bg of bmlData.groups) { if (bg.urlGroupIds) bg.urlGroupIds = bg.urlGroupIds.filter(id => id !== group.id); } saveBmlData(); }
    urlGroups = urlGroups.filter(g => g.id !== group.id);
    saveUrlGroups(); renderUrlGroups(); renderBmlGroups(); toast('Group deleted', 'ok');
  });

  const body = document.createElement('div');
  body.className = 'url-group-body';
  const addRow = document.createElement('div');
  addRow.className = 'url-group-add-row';
  const input = document.createElement('input');
  input.className = 'input-field sm'; input.type = 'text'; input.placeholder = 'Add URL root to this group...';
  const addBtn = document.createElement('button');
  addBtn.className = 'add-btn sm'; addBtn.textContent = 'Add';
  const doAdd = () => {
    const p = normalise(input.value);
    if (!p) return;
    if (group.roots.includes(p)) { toast('Already in this group', 'err'); return; }
    group.roots.push(p); input.value = ''; saveUrlGroups(); renderUrlGroups(); toast('✓ Added ' + p, 'ok');
  };
  addBtn.addEventListener('click', doAdd);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doAdd(); });
  addRow.append(input, addBtn);

  const rootsList = document.createElement('div');
  rootsList.className = 'url-group-roots';
  if (group.roots.length === 0) {
    const msg = document.createElement('div'); msg.className = 'url-group-empty'; msg.textContent = 'No roots in this group yet.';
    rootsList.appendChild(msg);
  } else {
    for (const pattern of group.roots) {
      const match = isMatch(pattern);
      const row = document.createElement('div');
      row.className = 'url-group-root-row' + (match ? ' is-match' : '');
      row.innerHTML = `<span class="root-icon">${iconFor(pattern)}</span><span class="root-pattern">${pattern}</span><span class="root-match-pill">✓ active</span><button class="root-del" title="Remove">×</button>`;
      row.querySelector('.root-del').addEventListener('click', () => { group.roots = group.roots.filter(r => r !== pattern); saveUrlGroups(); renderUrlGroups(); });
      rootsList.appendChild(row);
    }
  }
  body.append(addRow, rootsList);
  card.append(header, body);
  return card;
}

function addUrlGroup() {
  const nameInput = document.getElementById('new-group-name');
  const name = nameInput.value.trim();
  if (!name) { toast('Group name required', 'err'); return; }
  urlGroups.push({ id: uid(), name, emoji: selectedGroupEmoji, collapsed: false, roots: [] });
  nameInput.value = ''; selectedGroupEmoji = '📂';
  document.getElementById('new-group-emoji-btn').childNodes[0].textContent = '📂';
  saveUrlGroups(); renderUrlGroups(); renderBmlGroups(); toast('✓ Group created', 'ok');
}

function saveUrlGroups() {
  chrome.storage.sync.set({ [GROUPS_KEY]: urlGroups });
  broadcastRootsUpdate();
}

/* ══════════════════════════════════════════════════
   BOOKMARKLET GROUPS (tab 2)
   ══════════════════════════════════════════════════ */

function renderBmlGroups() {
  const container = document.getElementById('bml-groups-container');
  const empty = document.getElementById('bml-groups-empty');
  container.querySelectorAll('.bml-group-card').forEach(el => el.remove());
  if (!bmlData || bmlData.groups.length === 0) { empty.style.display = ''; }
  else {
    empty.style.display = 'none';
    for (const group of bmlData.groups) container.appendChild(buildBmlGroupCard(group));
  }
  renderHotkeySlots();
}

function findItemName(itemId) {
  const item = bmlFindItemById(bmlData, itemId);
  return item ? item.name : null;
}

function closeBmlItemModal() {
  const overlay = document.getElementById('bml-edit-overlay');
  overlay?.classList.remove('open');
  overlay?.setAttribute('aria-hidden', 'true');
  document.querySelector('.bml-edit-modal')?.classList.remove('notes-wide');
  bmlEditMode = null;
}

function openBmlGroupModal(groupId) {
  const group = bmlData?.groups?.find(g => g.id === groupId);
  if (!group) return;
  bmlEditMode = { type: 'group', groupId };
  document.querySelector('.bml-edit-modal')?.classList.remove('notes-wide');

  document.getElementById('bml-edit-title').textContent = 'Edit Group';
  const body = document.getElementById('bml-edit-body');
  body.innerHTML = '';

  const nameField = document.createElement('div');
  nameField.className = 'bml-edit-field';
  nameField.innerHTML = `<label class="bml-edit-label">Name</label>`;
  const nameInput = document.createElement('input');
  nameInput.className = 'input-field';
  nameInput.id = 'bml-edit-group-name';
  nameInput.type = 'text';
  nameInput.placeholder = 'Group name';
  nameInput.value = group.name || '';
  nameField.appendChild(nameInput);

  const emojiField = document.createElement('div');
  emojiField.className = 'bml-edit-field';
  emojiField.innerHTML = `<label class="bml-edit-label">Icon</label>`;
  const emojiGrid = document.createElement('div');
  emojiGrid.className = 'bml-edit-emoji-grid';
  emojiGrid.id = 'bml-edit-group-emoji-grid';
  const currentEmoji = group.emoji || '📂';
  const groupEmojiList = GROUP_EMOJIS.includes(currentEmoji) ? GROUP_EMOJIS : [currentEmoji, ...GROUP_EMOJIS];
  for (const e of groupEmojiList) {
    const opt = document.createElement('div');
    opt.className = 'bml-edit-emoji-opt' + (currentEmoji === e ? ' active' : '');
    opt.textContent = e;
    opt.dataset.emoji = e;
    opt.addEventListener('click', () => {
      emojiGrid.querySelectorAll('.bml-edit-emoji-opt').forEach(x => x.classList.remove('active'));
      opt.classList.add('active');
    });
    emojiGrid.appendChild(opt);
  }
  emojiField.appendChild(emojiGrid);

  body.append(nameField, emojiField);

  const overlay = document.getElementById('bml-edit-overlay');
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  nameInput.focus();
}

function openBmlItemModal(groupId, itemId) {
  const group = bmlData?.groups?.find(g => g.id === groupId);
  if (!group) return;
  const item = itemId ? group.items.find(i => i.id === itemId) : null;
  bmlEditMode = { groupId, itemId: itemId || null };
  document.querySelector('.bml-edit-modal')?.classList.remove('notes-wide');

  document.getElementById('bml-edit-title').textContent = item ? 'Edit Bookmarklet' : 'New Bookmarklet';
  const body = document.getElementById('bml-edit-body');
  body.innerHTML = '';

  const nameField = document.createElement('div');
  nameField.className = 'bml-edit-field';
  nameField.innerHTML = `<label class="bml-edit-label">Name</label>`;
  const nameInput = document.createElement('input');
  nameInput.className = 'input-field';
  nameInput.id = 'bml-edit-name';
  nameInput.type = 'text';
  nameInput.placeholder = 'e.g. OSGi Bundles';
  nameInput.value = item?.name || '';
  nameField.appendChild(nameInput);

  const groupField = document.createElement('div');
  groupField.className = 'bml-edit-field';
  groupField.innerHTML = `<label class="bml-edit-label">Group</label>`;
  const groupSelect = document.createElement('select');
  groupSelect.className = 'select-field';
  groupSelect.id = 'bml-edit-group';
  for (const g of bmlData.groups) {
    const opt = document.createElement('option');
    opt.value = g.id;
    opt.textContent = `${g.emoji || '📂'} ${g.name}`;
    if (g.id === groupId) opt.selected = true;
    groupSelect.appendChild(opt);
  }
  groupField.appendChild(groupSelect);

  const typeField = document.createElement('div');
  typeField.className = 'bml-edit-field';
  typeField.innerHTML = `<label class="bml-edit-label">Type</label>`;
  const typeSelect = document.createElement('select');
  typeSelect.className = 'select-field';
  typeSelect.id = 'bml-edit-type';
  for (const [k, v] of Object.entries(TYPE_META)) {
    const opt = document.createElement('option');
    opt.value = k;
    opt.textContent = v.label;
    if ((item?.type || 'path') === k) opt.selected = true;
    typeSelect.appendChild(opt);
  }
  typeField.appendChild(typeSelect);

  const configArea = document.createElement('div');
  configArea.id = 'bml-edit-config';
  configArea.style.display = 'flex';
  configArea.style.flexDirection = 'column';
  configArea.style.gap = '14px';

  function buildConfigFields(type, cfg) {
    configArea.innerHTML = '';
    cfg = cfg || {};
    if (type === 'replace') {
      const f1 = document.createElement('div');
      f1.className = 'bml-edit-field';
      f1.innerHTML = `<label class="bml-edit-label">Find</label>`;
      const findIn = document.createElement('input');
      findIn.className = 'input-field'; findIn.id = 'bml-edit-find'; findIn.type = 'text';
      findIn.placeholder = 'author.prod'; findIn.value = cfg.find || '';
      f1.appendChild(findIn);
      const f2 = document.createElement('div');
      f2.className = 'bml-edit-field';
      f2.innerHTML = `<label class="bml-edit-label">Replace with</label>`;
      const repIn = document.createElement('input');
      repIn.className = 'input-field'; repIn.id = 'bml-edit-replace'; repIn.type = 'text';
      repIn.placeholder = 'author.staging'; repIn.value = cfg.replaceWith || '';
      f2.appendChild(repIn);
      configArea.append(f1, f2);
    } else if (type === 'script') {
      const f = document.createElement('div');
      f.className = 'bml-edit-field';
      f.innerHTML = `<label class="bml-edit-label">JavaScript / Bookmarklet code</label>`;
      const ta = document.createElement('textarea');
      ta.className = 'input-field bml-edit-textarea';
      ta.id = 'bml-edit-code';
      ta.placeholder = TYPE_META.script.placeholder;
      ta.value = cfg.code || '';
      f.appendChild(ta);
      configArea.appendChild(f);
    } else {
      const f = document.createElement('div');
      f.className = 'bml-edit-field';
      const label = type === 'path' ? 'Path' : type === 'query' ? 'Query string (no leading ?)' : 'Target root (origin)';
      f.innerHTML = `<label class="bml-edit-label">${label}</label>`;
      const inp = document.createElement('input');
      inp.className = 'input-field';
      inp.id = 'bml-edit-config';
      inp.type = 'text';
      inp.placeholder = TYPE_META[type]?.placeholder || '';
      if (type === 'path') inp.value = cfg.path || '';
      else if (type === 'query') inp.value = cfg.query || '';
      else if (type === 'switchroot') inp.value = cfg.targetRoot || '';
      f.appendChild(inp);
      configArea.appendChild(f);
    }
  }
  buildConfigFields(item?.type || 'path', item?.config || null);
  typeSelect.addEventListener('change', () => buildConfigFields(typeSelect.value, null));

  const notesField = document.createElement('div');
  notesField.className = 'bml-edit-field';
  notesField.innerHTML = `<label class="bml-edit-label">Notes</label>`;
  const notesTa = document.createElement('textarea');
  notesTa.className = 'input-field bml-edit-notes';
  notesTa.id = 'bml-edit-notes';
  notesTa.placeholder = 'What does this bookmarklet do?';
  notesTa.value = item?.notes || '';
  notesField.appendChild(notesTa);

  const emojiField = document.createElement('div');
  emojiField.className = 'bml-edit-field';
  emojiField.innerHTML = `<label class="bml-edit-label">Icon</label>`;
  const emojiGrid = document.createElement('div');
  emojiGrid.className = 'bml-edit-emoji-grid';
  emojiGrid.id = 'bml-edit-emoji-grid';
  const currentEmoji = item?.emoji || TYPE_META[item?.type || 'path']?.icon || '🔗';
  const itemEmojiList = ITEM_EMOJIS.includes(currentEmoji) ? ITEM_EMOJIS : [currentEmoji, ...ITEM_EMOJIS];
  for (const e of itemEmojiList) {
    const opt = document.createElement('div');
    opt.className = 'bml-edit-emoji-opt' + (currentEmoji === e ? ' active' : '');
    opt.textContent = e;
    opt.dataset.emoji = e;
    opt.addEventListener('click', () => {
      emojiGrid.querySelectorAll('.bml-edit-emoji-opt').forEach(x => x.classList.remove('active'));
      opt.classList.add('active');
    });
    emojiGrid.appendChild(opt);
  }
  emojiField.appendChild(emojiGrid);

  const colorField = document.createElement('div');
  colorField.className = 'bml-edit-field';
  colorField.innerHTML = `<label class="bml-edit-label">Icon background</label>`;
  const colorRow = document.createElement('div');
  colorRow.className = 'bml-edit-color-row';
  colorRow.id = 'bml-edit-color-row';
  const currentBg = item?.bg || BG_COLORS[0];
  for (const c of BG_COLORS) {
    const sw = document.createElement('div');
    sw.className = 'bml-edit-color-swatch' + (currentBg === c ? ' active' : '');
    sw.style.background = c;
    sw.dataset.color = c;
    sw.addEventListener('click', () => {
      colorRow.querySelectorAll('.bml-edit-color-swatch').forEach(x => x.classList.remove('active'));
      sw.classList.add('active');
    });
    colorRow.appendChild(sw);
  }
  colorField.appendChild(colorRow);

  body.append(nameField, groupField, typeField, configArea, notesField, emojiField, colorField);

  const overlay = document.getElementById('bml-edit-overlay');
  overlay.classList.add('open');
  overlay.setAttribute('aria-hidden', 'false');
  nameInput.focus();
}

function saveBmlItemModal() {
  if (!bmlEditMode || !bmlData) return;

  if (bmlEditMode.type === 'group') {
    const group = bmlData.groups.find(g => g.id === bmlEditMode.groupId);
    if (!group) return;
    const name = document.getElementById('bml-edit-group-name')?.value?.trim();
    if (!name) { toast('Group name required', 'err'); return; }
    const emoji = document.getElementById('bml-edit-group-emoji-grid')?.querySelector('.active')?.dataset?.emoji
      || group.emoji || '📂';
    group.name = name;
    group.emoji = emoji;
    saveBmlData();
    renderBmlGroups();
    broadcastRootsUpdate();
    closeBmlItemModal();
    toast('✓ Group updated', 'ok');
    return;
  }

  if (bmlEditMode.type === 'notes') {
    let found = null;
    for (const g of bmlData.groups) {
      found = g.items.find(i => i.id === bmlEditMode.itemId);
      if (found) break;
    }
    if (!found) return;
    const next = document.getElementById('opt-notes-only')?.value ?? bmlEditMode.notesDraft ?? '';
    if ((found.notes || '') !== next) found.notes = next;
    saveBmlData();
    renderBmlGroups();
    broadcastRootsUpdate();
    closeBmlItemModal();
    toast('✓ Notes saved', 'ok');
    return;
  }

  const group = bmlData.groups.find(g => g.id === bmlEditMode.groupId);
  if (!group) return;

  const name = document.getElementById('bml-edit-name')?.value?.trim();
  const type = document.getElementById('bml-edit-type')?.value;
  if (!name) { toast('Name required', 'err'); return; }

  const emoji = document.getElementById('bml-edit-emoji-grid')?.querySelector('.active')?.dataset?.emoji
    || TYPE_META[type]?.icon || '🔗';
  const bg = document.getElementById('bml-edit-color-row')?.querySelector('.active')?.dataset?.color
    || BG_COLORS[0];
  const notes = document.getElementById('bml-edit-notes')?.value ?? '';

  const config = {};
  if (type === 'replace') {
    config.find = document.getElementById('bml-edit-find')?.value?.trim() || '';
    config.replaceWith = document.getElementById('bml-edit-replace')?.value?.trim() || '';
  } else if (type === 'path') {
    config.path = document.getElementById('bml-edit-config')?.value?.trim() || '';
  } else if (type === 'query') {
    config.query = document.getElementById('bml-edit-config')?.value?.trim() || '';
  } else if (type === 'script') {
    config.code = document.getElementById('bml-edit-code')?.value?.trim() || '';
  } else if (type === 'switchroot') {
    config.targetRoot = document.getElementById('bml-edit-config')?.value?.trim() || '';
  }

  const targetGroupId = document.getElementById('bml-edit-group')?.value || bmlEditMode.groupId;
  const targetGroup = bmlData.groups.find(g => g.id === targetGroupId) || group;

  if (bmlEditMode.itemId) {
    const idx = group.items.findIndex(i => i.id === bmlEditMode.itemId);
    if (idx >= 0) {
      const updated = { ...group.items[idx], name, type, emoji, bg, config, notes };
      if (targetGroup.id !== group.id) {
        group.items.splice(idx, 1);
        targetGroup.items.push(updated);
      } else {
        group.items[idx] = updated;
      }
    }
    toast(targetGroup.id !== group.id ? `✓ Moved to ${targetGroup.name}` : '✓ Bookmarklet updated', 'ok');
  } else {
    targetGroup.items.push({ id: uid(), name, type, emoji, bg, config, notes });
    toast('✓ Bookmarklet added', 'ok');
  }

  saveBmlData();
  renderBmlGroups();
  broadcastRootsUpdate();
  closeBmlItemModal();
}

const NOTE_INFO_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="8" r="1.15" fill="currentColor"/></svg>';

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

function openOptionsNotesModal(item) {
  if (!item) return;
  const initial = item.notes || '';
  bmlEditMode = {
    type: 'notes',
    itemId: item.id,
    notesDraft: initial,
    notesEditing: !String(initial).trim()
  };

  document.querySelector('.bml-edit-modal')?.classList.add('notes-wide');
  document.getElementById('bml-edit-title').textContent = (item.name || 'Bookmarklet') + ' · Notes';
  const body = document.getElementById('bml-edit-body');
  body.innerHTML = '';

  const field = document.createElement('div');
  field.className = 'bml-edit-field';
  field.id = 'opt-notes-field';
  const label = document.createElement('label');
  label.className = 'bml-edit-label';
  label.textContent = 'Notes';
  const hint = document.createElement('div');
  hint.className = 'bml-notes-hint';
  hint.id = 'opt-notes-hint';
  field.append(label, hint);
  body.appendChild(field);

  const renderNotesBody = () => {
    const host = document.getElementById('opt-notes-field');
    if (!host) return;
    host.querySelector('#opt-notes-only')?.remove();
    host.querySelector('#opt-notes-view')?.remove();
    const draft = bmlEditMode?.notesDraft ?? '';
    const editing = !!bmlEditMode?.notesEditing;
    hint.textContent = editing
      ? 'Editing · one idea per line reads best · Save to keep changes'
      : 'Click the note to edit · one idea per line reads best';

    if (editing) {
      const ta = document.createElement('textarea');
      ta.className = 'bml-notes-textarea';
      ta.id = 'opt-notes-only';
      ta.placeholder = 'One step or idea per line…';
      ta.value = draft;
      ta.addEventListener('input', () => {
        if (bmlEditMode?.type === 'notes') bmlEditMode.notesDraft = ta.value;
      });
      host.insertBefore(ta, hint);
      ta.focus();
      const len = ta.value.length;
      try { ta.setSelectionRange(len, len); } catch (_) {}
      return;
    }

    const view = document.createElement('div');
    view.className = 'bml-notes-view';
    view.id = 'opt-notes-view';
    view.tabIndex = 0;
    view.title = 'Click to edit';
    const pretty = prettifyNotesText(draft);
    if (!pretty) {
      view.classList.add('is-empty');
      view.textContent = 'No notes yet — click to add some.';
    } else {
      pretty.split('\n').forEach((line) => {
        const row = document.createElement('div');
        row.className = 'bml-note-line';
        row.textContent = line || '\u00a0';
        view.appendChild(row);
      });
    }
    const startEdit = () => {
      if (bmlEditMode?.type !== 'notes') return;
      if (draft.trim() && !/\n/.test(draft)) bmlEditMode.notesDraft = prettifyNotesText(draft);
      bmlEditMode.notesEditing = true;
      renderNotesBody();
    };
    view.addEventListener('click', startEdit);
    view.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startEdit(); }
    });
    host.insertBefore(view, hint);
  };

  renderNotesBody();
  const overlay = document.getElementById('bml-edit-overlay');
  overlay?.classList.add('open');
  overlay?.setAttribute('aria-hidden', 'false');
}

function renderHotkeySlots() {
  const grid = document.getElementById('hotkey-slots-grid');
  if (!grid) return;
  grid.innerHTML = '';
  for (let s = 1; s <= BML_HOTKEY_SLOTS; s++) {
    const key = String(s);
    const itemId = bmlHotkeys[key];
    const name = itemId ? findItemName(itemId) : null;
    const card = document.createElement('div');
    card.className = 'hotkey-slot-card';
    card.innerHTML = `
      <div class="hotkey-slot-num">${s}</div>
      <div class="hotkey-slot-info">
        ${name
          ? `<div class="hotkey-slot-name">${name}</div>`
          : `<div class="hotkey-slot-empty">${itemId ? '(missing bookmarklet)' : 'Empty'}</div>`}
        <div class="hotkey-slot-hint">${s <= 4 ? 'Ctrl+Shift+' + s : 'Set in Chrome shortcuts'}</div>
      </div>
    `;
    grid.appendChild(card);
  }
}

function setHotkeySlot(slot, itemId) {
  bmlAssignHotkeySlot(slot, itemId || null, (err, next) => {
    if (err) { toast('Hotkey save failed: ' + err.message, 'err'); return; }
    bmlHotkeys = next || {};
    renderBmlGroups();
    broadcastRootsUpdate();
    toast(itemId ? `✓ Slot ${slot} assigned` : `Slot ${slot} cleared`, 'ok');
  });
}

function buildBmlGroupCard(group) {
  const card = document.createElement('div');
  card.className = 'bml-group-card' + (group.collapsed ? ' collapsed' : '');
  card.dataset.gid = group.id;

  // ── Drag-and-drop for reordering ──
  let dragFromHandle = false;
  card.draggable = false; // start disabled, enable on handle mousedown
  card.addEventListener('dragstart', (e) => {
    if (!dragFromHandle) { e.preventDefault(); return; }
    dragGroupId = group.id;
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
  });
  card.addEventListener('dragend', () => {
    card.classList.remove('dragging');
    card.draggable = false;
    dragFromHandle = false;
    dragGroupId = null;
    document.querySelectorAll('.bml-group-card.drag-over').forEach(c => c.classList.remove('drag-over'));
  });
  card.addEventListener('dragover', (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragGroupId && dragGroupId !== group.id) card.classList.add('drag-over');
    else if (dragItem && dragItem.groupId !== group.id) card.classList.add('item-drag-over');
  });
  card.addEventListener('dragleave', (e) => {
    if (!card.contains(e.relatedTarget)) {
      card.classList.remove('drag-over');
      card.classList.remove('item-drag-over');
    }
  });
  card.addEventListener('drop', (e) => {
    e.preventDefault();
    card.classList.remove('drag-over');
    card.classList.remove('item-drag-over');
    if (dragItem) {
      if (dragItem.groupId === group.id) return;
      const srcGroup = bmlData.groups.find(g => g.id === dragItem.groupId);
      if (!srcGroup) return;
      const srcIdx = srcGroup.items.findIndex(i => i.id === dragItem.itemId);
      if (srcIdx < 0) return;
      const [moved] = srcGroup.items.splice(srcIdx, 1);
      group.items.push(moved);
      dragItem = null;
      saveBmlData(); renderBmlGroups(); broadcastRootsUpdate();
      toast(`✓ Moved to ${group.name}`, 'ok');
      return;
    }
    if (!dragGroupId || dragGroupId === group.id) return;
    const srcIdx = bmlData.groups.findIndex(g => g.id === dragGroupId);
    const tgtIdx = bmlData.groups.findIndex(g => g.id === group.id);
    if (srcIdx < 0 || tgtIdx < 0) return;
    const [moved] = bmlData.groups.splice(srcIdx, 1);
    bmlData.groups.splice(tgtIdx, 0, moved);
    saveBmlData(); renderBmlGroups(); broadcastRootsUpdate();
  });

  // Header
  const header = document.createElement('div');
  header.className = 'bml-group-card-header';
  header.innerHTML = `
    <span class="drag-handle" title="Drag to reorder">⠿</span>
    <span class="bml-group-card-chevron">▾</span>
    <span class="bml-group-card-emoji">${group.emoji || '📂'}</span>
    <span class="bml-group-card-name">${group.name}</span>
    <span class="bml-group-card-count">${group.items.length} bookmarklet${group.items.length !== 1 ? 's' : ''}</span>
    <div class="bml-group-card-actions">
      <button class="icon-btn edit-bml-group-btn" title="Edit group">✏️</button>
      <button class="icon-btn danger delete-bml-group-btn" title="Delete group">🗑</button>
    </div>
  `;
  header.addEventListener('click', (e) => {
    if (e.target.closest('.bml-group-card-actions') || e.target.closest('.drag-handle')) return;
    group.collapsed = !group.collapsed; saveBmlData(); renderBmlGroups();
  });
  header.querySelector('.drag-handle').addEventListener('mousedown', () => {
    dragFromHandle = true;
    card.draggable = true;
  });
  header.querySelector('.edit-bml-group-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    openBmlGroupModal(group.id);
  });
  header.querySelector('.delete-bml-group-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!confirm(`Delete bookmarklet group "${group.name}" and all its bookmarklets?`)) return;
    const ids = new Set(group.items.map(i => i.id));
    const next = { ...bmlHotkeys };
    for (const [s, id] of Object.entries(next)) {
      if (ids.has(id)) delete next[s];
    }
    bmlHotkeys = next;
    bmlData.groups = bmlData.groups.filter(g => g.id !== group.id);
    bmlSaveHotkeys(next, () => {
      saveBmlData(); renderBmlGroups(); broadcastRootsUpdate(); toast('Group deleted', 'ok');
    });
  });

  // Body
  const body = document.createElement('div');
  body.className = 'bml-group-card-body';

  // Items list
  const itemsList = document.createElement('div');
  itemsList.className = 'bml-items-list';
  if (group.items.length === 0) {
    const msg = document.createElement('div'); msg.className = 'bml-items-empty'; msg.textContent = 'No bookmarklets yet.';
    itemsList.appendChild(msg);
  } else {
    for (const item of group.items) {
      const row = document.createElement('div');
      row.className = 'bml-item-row';
      row.draggable = false;
      const currentSlot = bmlSlotForItem(bmlHotkeys, item.id);
      const hasNotes = !!(item.notes && String(item.notes).trim());
      row.innerHTML = `
        <span class="bml-item-drag-handle" title="Drag to reorder or move to another group">⠿</span>
        <div class="bml-item-icon" style="background:${item.bg || '#1a1a2a'}">${item.emoji || '🔗'}</div>
        <span class="bml-item-name">${item.name}</span>
        <span class="bml-item-type-badge">${TYPE_LABELS[item.type] || item.type}</span>
        <div class="bml-item-trail">
          <div class="bml-hotkey-slot">
            ${currentSlot ? `<span class="bml-hotkey-chip" title="Speed-dial slot ${currentSlot}">${currentSlot}</span>` : ''}
            <select class="bml-hotkey-select${currentSlot ? ' has-slot' : ''}" title="Speed-dial slot">
              <option value="">Key -</option>
              ${[1,2,3,4,5,6,7,8,9].map(n => {
                const taken = bmlHotkeys[String(n)];
                const label = taken && taken !== item.id
                  ? `${n} (in use)`
                  : String(n);
                return `<option value="${n}"${currentSlot === String(n) ? ' selected' : ''}>${label}</option>`;
              }).join('')}
            </select>
          </div>
          <div class="bml-note-wrap">
            <button class="bml-note-btn${hasNotes ? ' has-notes' : ''}" type="button" title="${hasNotes ? 'View notes' : 'Add notes'}" aria-label="${hasNotes ? 'View notes' : 'Add notes'}">${NOTE_INFO_ICON}</button>
          </div>
          <button class="icon-btn bml-item-edit" title="Edit">✏️</button>
          <button class="icon-btn danger bml-item-del" title="Delete">🗑</button>
        </div>
      `;
      let itemDragFromHandle = false;
      row.querySelector('.bml-item-drag-handle').addEventListener('mousedown', (e) => {
        e.stopPropagation();
        itemDragFromHandle = true;
        row.draggable = true;
      });
      row.addEventListener('dragstart', (e) => {
        if (!itemDragFromHandle) { e.preventDefault(); return; }
        e.stopPropagation();
        dragItem = { groupId: group.id, itemId: item.id };
        row.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      row.addEventListener('dragend', () => {
        row.classList.remove('dragging');
        row.draggable = false;
        itemDragFromHandle = false;
        dragItem = null;
        document.querySelectorAll('.bml-item-row.drag-over').forEach(r => r.classList.remove('drag-over'));
        document.querySelectorAll('.bml-group-card.item-drag-over').forEach(c => c.classList.remove('item-drag-over'));
      });
      row.addEventListener('dragover', (e) => {
        if (!dragItem || dragItem.itemId === item.id) return;
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = 'move';
        row.classList.add('drag-over');
      });
      row.addEventListener('dragleave', () => { row.classList.remove('drag-over'); });
      row.addEventListener('drop', (e) => {
        if (!dragItem || dragItem.itemId === item.id) return;
        e.preventDefault();
        e.stopPropagation();
        row.classList.remove('drag-over');
        const srcGroup = bmlData.groups.find(g => g.id === dragItem.groupId);
        if (!srcGroup) return;
        const srcIdx = srcGroup.items.findIndex(i => i.id === dragItem.itemId);
        if (srcIdx < 0) return;
        const [moved] = srcGroup.items.splice(srcIdx, 1);
        const tgtIdx = group.items.findIndex(i => i.id === item.id);
        group.items.splice(tgtIdx >= 0 ? tgtIdx : group.items.length, 0, moved);
        const movedAcross = srcGroup.id !== group.id;
        dragItem = null;
        saveBmlData(); renderBmlGroups(); broadcastRootsUpdate();
        if (movedAcross) toast(`✓ Moved to ${group.name}`, 'ok');
      });
      row.querySelector('.bml-note-btn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openOptionsNotesModal(item);
      });
      row.querySelector('.bml-hotkey-select').addEventListener('change', (e) => {
        e.stopPropagation();
        const val = e.target.value;
        if (val) setHotkeySlot(val, item.id);
        else if (currentSlot) setHotkeySlot(currentSlot, null);
      });
      row.querySelector('.bml-item-del').addEventListener('click', () => {
        group.items = group.items.filter(i => i.id !== item.id);
        bmlClearHotkeysForItem(item.id, (err, next) => {
          if (!err && next) bmlHotkeys = next;
          saveBmlData(); renderBmlGroups(); broadcastRootsUpdate();
        });
      });
      row.querySelector('.bml-item-edit').addEventListener('click', () => {
        openBmlItemModal(group.id, item.id);
      });
      itemsList.appendChild(row);
    }
  }

  const addBmlBtn = document.createElement('button');
  addBmlBtn.className = 'ghost-btn';
  addBmlBtn.textContent = '+ Add bookmarklet';
  addBmlBtn.addEventListener('click', () => openBmlItemModal(group.id, null));

  // URL group linking
  const linkSection = document.createElement('div');
  linkSection.className = 'link-section';
  const linkLabel = document.createElement('div');
  linkLabel.className = 'link-label'; linkLabel.textContent = 'Show on URL groups';
  const linkChips = document.createElement('div');
  linkChips.className = 'link-chips';
  const linkedIds = group.urlGroupIds || [];

  if (urlGroups.length === 0) {
    const note = document.createElement('div'); note.className = 'link-all-note';
    note.textContent = 'No URL groups defined yet - this group shows on all roots.';
    linkChips.appendChild(note);
  } else {
    const allChip = document.createElement('div');
    allChip.className = 'link-chip' + (linkedIds.length === 0 ? ' active' : '');
    allChip.textContent = '🌐 All roots';
    allChip.addEventListener('click', () => {
      group.urlGroupIds = []; saveBmlData(); renderBmlGroups(); broadcastRootsUpdate(); toast('✓ Shows on all roots', 'ok');
    });
    linkChips.appendChild(allChip);
    for (const ug of urlGroups) {
      const chip = document.createElement('div');
      chip.className = 'link-chip' + (linkedIds.includes(ug.id) ? ' active' : '');
      chip.textContent = `${ug.emoji || '📂'} ${ug.name}`;
      chip.addEventListener('click', () => {
        if (!group.urlGroupIds) group.urlGroupIds = [];
        if (group.urlGroupIds.includes(ug.id)) group.urlGroupIds = group.urlGroupIds.filter(id => id !== ug.id);
        else group.urlGroupIds.push(ug.id);
        saveBmlData(); renderBmlGroups(); broadcastRootsUpdate(); toast('✓ Updated', 'ok');
      });
      linkChips.appendChild(chip);
    }
  }
  linkSection.append(linkLabel, linkChips);

  body.append(itemsList, addBmlBtn, linkSection);
  card.append(header, body);
  return card;
}

function addBmlGroup() {
  const nameInput = document.getElementById('new-bml-group-name');
  const name = nameInput.value.trim();
  if (!name) { toast('Group name required', 'err'); return; }
  if (!bmlData) bmlData = { groups: [] };
  bmlData.groups.push({ id: uid(), name, emoji: selectedBmlGroupEmoji, collapsed: false, items: [], urlGroupIds: [] });
  nameInput.value = ''; selectedBmlGroupEmoji = '📂';
  document.getElementById('new-bml-group-emoji-btn').childNodes[0].textContent = '📂';
  saveBmlData(); renderBmlGroups(); broadcastRootsUpdate(); toast('✓ Group created', 'ok');
}

function saveBmlData() {
  if (!bmlData) return;
  bmlSaveLibrary(bmlData, err => {
    if (err) toast('Save failed: ' + err.message, 'err');
  });
}

/* ══════════════════════════════════════════════════
   BROADCAST
   ══════════════════════════════════════════════════ */

function broadcastRootsUpdate() {
  const allRoots = [...roots];
  for (const g of urlGroups) { for (const r of g.roots) { if (!allRoots.includes(r)) allRoots.push(r); } }
  chrome.tabs.query({}, tabs => {
    for (const tab of tabs) {
      chrome.tabs.sendMessage(tab.id, { type: 'BML_ROOTS_UPDATED', roots: allRoots, urlGroups, bmlData, hotkeys: bmlHotkeys }).catch(() => {});
    }
  });
}

/* ══════════════════════════════════════════════════
   EMOJI PICKERS
   ══════════════════════════════════════════════════ */

function initEmojiPicker(btnId, dropdownId, getSelected, setSelected) {
  const btn = document.getElementById(btnId);
  const dropdown = document.getElementById(dropdownId);
  for (const e of GROUP_EMOJIS) {
    const opt = document.createElement('div');
    opt.className = 'emoji-opt' + (e === getSelected() ? ' active' : '');
    opt.textContent = e;
    opt.addEventListener('click', (ev) => {
      ev.stopPropagation();
      setSelected(e); btn.childNodes[0].textContent = e;
      dropdown.querySelectorAll('.emoji-opt').forEach(o => o.classList.remove('active'));
      opt.classList.add('active'); dropdown.classList.remove('open');
    });
    dropdown.appendChild(opt);
  }
  btn.addEventListener('click', (e) => { e.stopPropagation(); dropdown.classList.toggle('open'); });
}

document.addEventListener('click', () => {
  document.querySelectorAll('.emoji-dropdown').forEach(d => d.classList.remove('open'));
  document.querySelectorAll('.root-group-dropdown.open').forEach(d => d.classList.remove('open'));
});

// Reset drag state if mouseup happens without a successful drag
document.addEventListener('mouseup', () => {
  document.querySelectorAll('.bml-group-card, .bml-item-row').forEach(c => { c.draggable = false; });
});

/* ══════════════════════════════════════════════════
   THEME
   ══════════════════════════════════════════════════ */

function initTheme() {
  const sel = document.getElementById('theme-select');
  let accentOverrides = {};
  for (const [id, theme] of Object.entries(BML_THEMES)) {
    const opt = document.createElement('option');
    opt.value = id; opt.textContent = theme.name;
    sel.appendChild(opt);
  }

  const applyOptionsTheme = (themeId) => {
    const accent = accentOverrides[themeId] || null;
    bmlApplyTheme(themeId, document.documentElement, accent);
  };

  bmlLoadThemeId((themeId) => {
    sel.value = themeId;
    if (typeof bmlLoadAccentOverrides === 'function') {
      bmlLoadAccentOverrides((map) => {
        accentOverrides = map || {};
        applyOptionsTheme(themeId);
      });
    } else {
      applyOptionsTheme(themeId);
    }
  });

  const perfSlider = document.getElementById('perf-slider');
  const perfLabel = document.getElementById('perf-label');
  if (perfSlider && typeof bmlLoadPerfLevel === 'function') {
    bmlLoadPerfLevel((perf) => {
      const cfg = BML_PERF_LEVELS[perf] || BML_PERF_LEVELS.balanced;
      perfSlider.value = String(cfg.idx);
      if (perfLabel) perfLabel.textContent = cfg.label;
      bmlApplyPerfLevel(perf, document.documentElement);
    });
    perfSlider.addEventListener('input', () => {
      const perf = BML_PERF_ORDER[Number(perfSlider.value)] || 'balanced';
      const cfg = BML_PERF_LEVELS[perf];
      if (perfLabel) perfLabel.textContent = cfg.label;
      bmlApplyPerfLevel(perf, document.documentElement);
      chrome.storage.sync.set({ [BML_PERF_KEY]: perf });
      chrome.tabs.query({}, tabs => {
        for (const tab of tabs) {
          chrome.tabs.sendMessage(tab.id, { type: 'BML_PERF_UPDATED', perf }).catch(() => {});
        }
      });
      toast('Effects: ' + cfg.label, 'ok');
    });
  }

  sel.addEventListener('change', () => {
    const themeId = sel.value;
    applyOptionsTheme(themeId);
    chrome.storage.sync.set({ [BML_THEME_KEY]: themeId, [BML_UI_REV_KEY]: BML_UI_REV });
    // Broadcast to all content scripts
    chrome.tabs.query({}, tabs => {
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, { type: 'BML_THEME_UPDATED', theme: themeId }).catch(() => {});
      }
    });
    toast('Theme: ' + (BML_THEMES[themeId]?.name || themeId), 'ok');
  });

  // Pick up accent changes made from the sidebar theme menu
  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync' || !changes[BML_ACCENT_KEY]) return;
      if (typeof bmlLoadAccentOverrides === 'function') {
        bmlLoadAccentOverrides((map) => {
          accentOverrides = map || {};
          applyOptionsTheme(sel.value);
        });
      }
    });
  } catch (_) {}
}

/* ══════════════════════════════════════════════════
   TOAST
   ══════════════════════════════════════════════════ */

let toastTimer;
function toast(msg, type = '') {
  const el = document.getElementById('toast');
  el.textContent = msg; el.className = `show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 2200);
}

/* ══════════════════════════════════════════════════
   INIT
   ══════════════════════════════════════════════════ */

chrome.storage.sync.get([ROOTS_KEY, GROUPS_KEY], r => {
  roots = r[ROOTS_KEY] || [];
  urlGroups = r[GROUPS_KEY] || [];

  bmlLoadLibrary(stored => {
    bmlData = stored || { groups: [] };
    bmlLoadHotkeys(map => {
      bmlHotkeys = map || {};

    chrome.tabs.query({ active: true, lastFocusedWindow: true }, ([tab]) => {
      try {
        const u = new URL(tab?.url || '');
        activeHostname = u.hostname; activePort = u.port;
        const badge = document.getElementById('active-tab-host');
        if (activeHostname) badge.textContent = 'Current tab: ' + activeHostname + (activePort ? ':' + activePort : '');
      } catch (_) {}
      renderRoots(); renderUrlGroups(); renderBmlGroups();
    });
    });
  });
});

initEmojiPicker('new-group-emoji-btn', 'new-group-emoji-dropdown', () => selectedGroupEmoji, (e) => { selectedGroupEmoji = e; });
initEmojiPicker('new-bml-group-emoji-btn', 'new-bml-group-emoji-dropdown', () => selectedBmlGroupEmoji, (e) => { selectedBmlGroupEmoji = e; });
initTheme();
updateLinkedBmlStatus();

/* ── Events ── */
document.getElementById('add-btn').addEventListener('click', () => { const i = document.getElementById('new-root-input'); addRoot(i.value); i.value = ''; });
document.getElementById('new-root-input').addEventListener('keydown', e => { if (e.key === 'Enter') { addRoot(e.target.value); e.target.value = ''; } });
document.getElementById('clear-roots-btn').addEventListener('click', () => { if (!confirm('Remove all global URL roots?')) return; roots = []; saveRoots(); renderRoots(); toast('All global roots cleared', 'ok'); });
document.getElementById('add-group-btn').addEventListener('click', addUrlGroup);
document.getElementById('new-group-name').addEventListener('keydown', e => { if (e.key === 'Enter') addUrlGroup(); });
document.getElementById('clear-groups-btn').addEventListener('click', () => {
  if (!confirm('Delete all URL groups and their roots?')) return;
  if (bmlData) { for (const bg of bmlData.groups) bg.urlGroupIds = []; saveBmlData(); }
  urlGroups = []; saveUrlGroups(); renderUrlGroups(); renderBmlGroups(); toast('All URL groups deleted', 'ok');
});

/* ── Export / Import roots & URL groups ── */
document.getElementById('export-roots-btn').addEventListener('click', () => {
  const data = { roots, urlGroups };
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'bookmarklets-roots.json'; a.click();
  URL.revokeObjectURL(url);
  toast('✓ Exported', 'ok');
});

document.getElementById('import-roots-btn').addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json';
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!Array.isArray(parsed.roots) && !Array.isArray(parsed.urlGroups)) throw new Error('Invalid format - expected { roots: [...], urlGroups: [...] }');
        const action = (roots.length > 0 || urlGroups.length > 0)
          ? confirm('You have existing roots.\n\nOK = Merge (add imported roots)\nCancel = Replace (overwrite everything)')
          : false;
        if (action) {
          // Merge roots
          for (const r of (parsed.roots || [])) {
            if (!roots.includes(r)) roots.push(r);
          }
          // Merge URL groups
          for (const g of (parsed.urlGroups || [])) {
            g.id = uid();
            urlGroups.push(g);
          }
        } else {
          roots = parsed.roots || [];
          urlGroups = parsed.urlGroups || [];
        }
        saveRoots(); saveUrlGroups(); renderRoots(); renderUrlGroups(); renderBmlGroups();
        toast('✓ Imported', 'ok');
      } catch (err) {
        toast('Import failed: ' + err.message, 'err');
      }
    };
    reader.readAsText(file);
  });
  input.click();
});

document.getElementById('add-bml-group-btn').addEventListener('click', addBmlGroup);
document.getElementById('new-bml-group-name').addEventListener('keydown', e => { if (e.key === 'Enter') addBmlGroup(); });

document.getElementById('bml-edit-close')?.addEventListener('click', closeBmlItemModal);
document.getElementById('bml-edit-cancel')?.addEventListener('click', closeBmlItemModal);
document.getElementById('bml-edit-save')?.addEventListener('click', saveBmlItemModal);
document.getElementById('bml-edit-overlay')?.addEventListener('click', (e) => {
  if (e.target.id === 'bml-edit-overlay') closeBmlItemModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.getElementById('bml-edit-overlay')?.classList.contains('open')) {
    closeBmlItemModal();
  }
});
document.getElementById('clear-bml-btn').addEventListener('click', () => {
  if (!confirm('Delete ALL bookmarklet groups, bookmarklets, and URL group links? This cannot be undone.')) return;
  bmlData = { groups: [] };
  bmlHotkeys = {};
  saveBmlData();
  bmlSaveHotkeys({}, () => {
    renderBmlGroups(); broadcastRootsUpdate(); toast('All bookmarklet data cleared', 'ok');
  });
});

document.getElementById('open-shortcuts-btn').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'OPEN_SHORTCUTS_PAGE' });
});
document.getElementById('open-nav-shortcuts-btn')?.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'OPEN_SHORTCUTS_PAGE' });
});

/* ── Export / Import bookmarklets ── */
document.getElementById('export-bml-btn').addEventListener('click', () => {
  if (!bmlData || bmlData.groups.length === 0) { toast('Nothing to export', 'err'); return; }
  // Export without urlGroupIds - they're not portable between setups
  const exportData = {
    groups: bmlData.groups.filter(g => !bmlIsPrivateGroup(g)).map(g => {
      const { urlGroupIds, ...rest } = g;
      return rest;
    }),
    hotkeys: bmlHotkeys || {}
  };
  const json = JSON.stringify(exportData, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'bookmarklets.json'; a.click();
  URL.revokeObjectURL(url);
  toast('✓ Exported', 'ok');
});

async function importBookmarkletsFromHandle(handle, { merge }) {
  const file = await handle.getFile();
  const name = handle.name || file.name || 'bookmarklets.json';
  const payload = bmlParseBookmarkletsJson(await file.text());
  for (const g of payload.data.groups || []) {
    delete g.urlGroupIds;
    if (!g.id) g.id = uid();
    if (!Array.isArray(g.items)) g.items = [];
    for (const item of g.items) { if (!item.id) item.id = uid(); }
  }

  if (merge) {
    for (const g of payload.data.groups || []) {
      g.id = uid();
      for (const item of g.items) item.id = uid();
      bmlData.groups.push(g);
    }
    saveBmlData(); renderBmlGroups(); broadcastRootsUpdate();
    toast('✓ Imported ' + (payload.data.groups || []).length + ' group(s) (hotkeys skipped on merge)', 'ok');
    return;
  }

  // Replace: re-link Refresh to this picked file, then overwrite storage
  if (bmlIsFileHandle(handle)) await bmlStoreFileHandle(handle);
  await applyRefreshPayload(payload, name);
}

document.getElementById('import-bml-btn').addEventListener('click', async () => {
  const doMerge = bmlData && bmlData.groups.length > 0
    ? confirm('You have existing bookmarklets.\n\nOK = Merge (add imported groups)\nCancel = Replace (overwrite + re-link Refresh to the file you pick)')
    : false;

  // Prefer File System Access so Replace also updates the linked Refresh handle.
  if (typeof showOpenFilePicker === 'function') {
    try {
      toast(doMerge ? 'Choose JSON to merge…' : 'Choose JSON to replace + link…', '');
      const [picked] = await showOpenFilePicker(BML_OPEN_PICKER_OPTS);
      await importBookmarkletsFromHandle(picked, { merge: doMerge });
    } catch (err) {
      if (err?.name === 'AbortError') return;
      toast('Import failed: ' + (err.message || String(err)), 'err');
    }
    return;
  }

  const input = document.createElement('input');
  input.type = 'file'; input.accept = '.json';
  input.addEventListener('change', () => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => {
      try {
        const parsed = JSON.parse(e.target.result);
        if (!Array.isArray(parsed.groups)) throw new Error('Invalid format - expected { groups: [...] }');
        for (const g of parsed.groups) {
          delete g.urlGroupIds;
          if (!g.id) g.id = uid();
          if (!Array.isArray(g.items)) g.items = [];
          for (const item of g.items) { if (!item.id) item.id = uid(); }
        }
        if (doMerge) {
          for (const g of parsed.groups) {
            g.id = uid();
            for (const item of g.items) item.id = uid();
            bmlData.groups.push(g);
          }
          saveBmlData(); renderBmlGroups(); broadcastRootsUpdate();
          toast('✓ Imported ' + parsed.groups.length + ' group(s) (hotkeys skipped on merge)', 'ok');
        } else {
          bmlData = { groups: parsed.groups };
          const importedHotkeys = (parsed.hotkeys && typeof parsed.hotkeys === 'object') ? parsed.hotkeys : {};
          const cleaned = {};
          for (const [s, id] of Object.entries(importedHotkeys)) {
            if (bmlFindItemById(bmlData, id)) cleaned[s] = id;
          }
          bmlHotkeys = cleaned;
          saveBmlData();
          bmlSaveHotkeys(cleaned, () => {
            renderBmlGroups(); broadcastRootsUpdate();
            toast('✓ Imported ' + parsed.groups.length + ' group(s) (Refresh link unchanged - use Refresh to re-link)', 'ok');
          });
        }
      } catch (err) {
        toast('Import failed: ' + err.message, 'err');
      }
    };
    reader.readAsText(file);
  });
  input.click();
});

async function applyRefreshPayload(payload, fileName) {
  payload.fileName = fileName;
  payload.resultMessage = 'Refreshed from ' + fileName;
  await bmlApplyBookmarkletsPayload(payload);
  bmlHotkeys = payload.hotkeys || {};
  await new Promise(resolve => {
    bmlLoadLibrary(stored => {
      bmlData = stored || { groups: [] };
      resolve();
    });
  });
  renderBmlGroups();
  broadcastRootsUpdate();
  toast('✓ Refreshed from ' + fileName, 'ok');
}

document.getElementById('save-linked-bml-btn')?.addEventListener('click', async () => {
  const btn = document.getElementById('save-linked-bml-btn');
  btn.disabled = true;
  try {
    let handle = await bmlGetFileHandle();
    if (!handle || !bmlIsFileHandle(handle)) {
      if (typeof showOpenFilePicker !== 'function') {
        toast('File System Access not supported in this browser - use Export instead', 'err');
        return;
      }
      toast('Choose bookmarklets.json to link and save…', '');
      const [picked] = await showOpenFilePicker(BML_OPEN_PICKER_OPTS);
      await bmlStoreFileHandle(picked);
      handle = picked;
    }
    const allowed = await bmlEnsureFilePermission(handle, 'readwrite');
    if (!allowed) {
      toast('Write permission was not granted', 'err');
      return;
    }
    const payload = {
      roots: (Array.isArray(roots) ? roots : []).filter(root => root !== 'mail.google.com'),
      urlGroups: (Array.isArray(urlGroups) ? urlGroups : []).filter(group => group?.id !== 'ug-private-gmail'),
      groups: (Array.isArray(bmlData?.groups) ? bmlData.groups : []).filter(group => !bmlIsPrivateGroup(group)),
      hotkeys: bmlHotkeys || {}
    };
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(payload, null, 2) + '\n');
    await writable.close();
    toast('✓ Saved to ' + (handle.name || 'bookmarklets.json'), 'ok');
    updateLinkedBmlStatus();
  } catch (err) {
    if (err?.name !== 'AbortError') {
      toast('Save failed: ' + (err?.message || err), 'err');
    }
  } finally {
    btn.disabled = false;
  }
});

async function updateLinkedBmlStatus() {
  const el = document.getElementById('linked-bml-status');
  if (!el) return;
  try {
    const handle = await bmlGetFileHandle();
    if (!handle || !bmlIsFileHandle(handle)) {
      el.textContent = 'No local file linked. Use Relink… or Import to choose bookmarklets.json.';
      return;
    }
    const meta = await new Promise(resolve => {
      chrome.storage.local.get('bml_linked_file', r => resolve(r.bml_linked_file || null));
    });
    const name = (meta && meta.name) || handle.name || 'bookmarklets.json';
    let quizHint = '';
    try {
      const allowed = await bmlEnsureFilePermission(handle, 'read');
      if (allowed) {
        const text = await (await handle.getFile()).text();
        if (/API_VER\s*=\s*['"]1\.81['"]/.test(text)) quizHint = ' · Quizzes API 1.81';
        else if (/api\/le\/1\.75\//.test(text) && /bulk-quiz-settings|Quiz Settings|Quizzes/.test(text)) quizHint = ' · Quizzes still on API 1.75';
      }
    } catch (_) {}
    const when = meta && meta.linkedAt ? (' · linked ' + new Date(meta.linkedAt).toLocaleString()) : '';
    el.textContent = 'Linked: ' + name + when + quizHint;
  } catch (err) {
    el.textContent = 'Linked file status unavailable.';
  }
}

document.getElementById('refresh-bml-btn').addEventListener('click', async () => {
  const btn = document.getElementById('refresh-bml-btn');
  btn.disabled = true;
  try {
    let handle = await bmlGetFileHandle();
    if (handle && bmlIsFileHandle(handle)) {
      const allowed = await bmlEnsureFilePermission(handle, 'read');
      if (allowed) {
        const file = await handle.getFile();
        const name = handle.name || file.name || 'bookmarklets.json';
        const payload = bmlParseBookmarkletsJson(await file.text());
        await applyRefreshPayload(payload, name);
        updateLinkedBmlStatus();
        return;
      }
    }

    if (typeof showOpenFilePicker !== 'function') {
      chrome.runtime.sendMessage({ type: 'BML_FILE_REFRESH' }, res => {
        if (chrome.runtime.lastError || !res?.ok) {
          toast(res?.error || chrome.runtime.lastError?.message || 'Refresh failed', 'err');
          return;
        }
        if (res.applied) {
          bmlLoadLibrary(stored => {
            bmlData = stored || { groups: [] };
            bmlLoadHotkeys(map => {
              bmlHotkeys = map || {};
              renderBmlGroups();
              broadcastRootsUpdate();
              toast('✓ Refreshed from ' + (res.name || 'linked file'), 'ok');
              updateLinkedBmlStatus();
            });
          });
          return;
        }
        toast('Confirm the file in the popup…', '');
      });
      return;
    }

    toast('Choose bookmarklets.json to link for Refresh…', '');
    const [picked] = await showOpenFilePicker(BML_OPEN_PICKER_OPTS);
    await bmlStoreFileHandle(picked);
    const file = await picked.getFile();
    const name = picked.name || file.name || 'bookmarklets.json';
    const payload = bmlParseBookmarkletsJson(await file.text());
    await applyRefreshPayload(payload, name);
    updateLinkedBmlStatus();
  } catch (err) {
    if (err?.name === 'AbortError') return;
    toast('Refresh failed: ' + (err.message || String(err)), 'err');
  } finally {
    btn.disabled = false;
  }
});

document.getElementById('relink-bml-btn')?.addEventListener('click', async () => {
  const btn = document.getElementById('relink-bml-btn');
  btn.disabled = true;
  try {
    if (typeof showOpenFilePicker !== 'function') {
      toast('File System Access not supported here - use Import bookmarklets instead', 'err');
      return;
    }
    toast('Choose the bookmarklets.json to link…', '');
    const [picked] = await showOpenFilePicker(BML_OPEN_PICKER_OPTS);
    await bmlStoreFileHandle(picked);
    const allowed = await bmlEnsureFilePermission(picked, 'read');
    if (!allowed) {
      toast('Read permission was not granted', 'err');
      return;
    }
    const file = await picked.getFile();
    const name = picked.name || file.name || 'bookmarklets.json';
    const payload = bmlParseBookmarkletsJson(await file.text());
    await applyRefreshPayload(payload, name);
    updateLinkedBmlStatus();
    toast('✓ Relinked and loaded ' + name, 'ok');
  } catch (err) {
    if (err?.name === 'AbortError') return;
    toast('Relink failed: ' + (err.message || String(err)), 'err');
  } finally {
    btn.disabled = false;
  }
});

function githubSyncStateLabel(meta) {
  if (!meta) return { text: 'Not synced', cls: '' };
  if (meta.lastError) return { text: 'Error', cls: 'err' };
  if (meta.updateAvailable) return { text: 'Update available', cls: 'warn' };
  if (meta.source === 'github' && meta.lastAppliedAt) return { text: 'Up to date', cls: 'ok' };
  if (meta.source === 'bundled') return { text: 'Shipped copy', cls: 'ok' };
  return { text: 'Synced', cls: 'ok' };
}

function formatGithubSyncStatus(meta) {
  if (!meta) return 'Pull bookmarklets.json from the public repo. URL-group links are kept.';
  const bits = [];
  if (meta.groupCount != null) bits.push(meta.groupCount + ' group' + (meta.groupCount === 1 ? '' : 's'));
  if (meta.lastAppliedAt) bits.push('Updated ' + new Date(meta.lastAppliedAt).toLocaleString());
  else if (meta.lastCheckedAt) bits.push('Checked ' + new Date(meta.lastCheckedAt).toLocaleString());
  if (meta.lastError) bits.push(meta.lastError);
  return bits.join(' · ') || 'Ready to sync from GitHub.';
}

function refreshGithubStatusUi(meta) {
  const el = document.getElementById('github-sync-status');
  const stateEl = document.getElementById('github-sync-state');
  const card = document.getElementById('github-sync-card');
  if (el) el.textContent = formatGithubSyncStatus(meta);
  const state = githubSyncStateLabel(meta);
  if (stateEl) {
    stateEl.textContent = state.text;
    stateEl.className = 'update-card-state' + (state.cls ? ' ' + state.cls : '');
  }
  if (card) card.classList.toggle('is-attention', !!meta?.updateAvailable);
}

function reloadBmlFromStorage(doneMsg, doneType) {
  bmlLoadLibrary(stored => {
    bmlData = stored || { groups: [] };
    bmlLoadHotkeys(map => {
      bmlHotkeys = map || {};
      renderBmlGroups();
      broadcastRootsUpdate();
      if (doneMsg) toast(doneMsg, doneType || 'ok');
    });
  });
}

function requestGithubStatus() {
  chrome.runtime.sendMessage({ type: 'BML_GITHUB_STATUS' }, res => {
    if (chrome.runtime.lastError || !res?.ok) {
      refreshGithubStatusUi({ lastError: res?.error || chrome.runtime.lastError?.message || 'Status unavailable' });
      return;
    }
    refreshGithubStatusUi(res.meta);
  });
}

document.getElementById('github-check-bml-btn').addEventListener('click', () => {
  const btn = document.getElementById('github-check-bml-btn');
  btn.disabled = true;
  toast('Checking GitHub…', '');
  chrome.runtime.sendMessage({ type: 'BML_GITHUB_CHECK', force: true }, res => {
    btn.disabled = false;
    if (chrome.runtime.lastError || !res?.ok) {
      toast(res?.error || chrome.runtime.lastError?.message || 'Check failed', 'err');
      requestGithubStatus();
      return;
    }
    refreshGithubStatusUi(res.meta);
    if (res.updateAvailable) toast('Update available on GitHub', 'ok');
    else toast('Already up to date', 'ok');
  });
});

function bmlConfirmDialog({ title, bodyHtml, okLabel = 'OK', cancelLabel = 'Cancel' } = {}) {
  return new Promise(resolve => {
    const overlay = document.getElementById('bml-confirm-overlay');
    const titleEl = document.getElementById('bml-confirm-title');
    const bodyEl = document.getElementById('bml-confirm-body');
    const okBtn = document.getElementById('bml-confirm-ok');
    const cancelBtn = document.getElementById('bml-confirm-cancel');
    const closeBtn = document.getElementById('bml-confirm-close');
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
      document.removeEventListener('keydown', onKey);
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', onCancel);
      closeBtn?.removeEventListener('click', onCancel);
      resolve(value);
    };
    const onOk = () => finish(true);
    const onCancel = () => finish(false);
    const onOverlay = (e) => { if (e.target === overlay) finish(false); };
    const onKey = (e) => {
      if (e.key === 'Escape') finish(false);
      if (e.key === 'Enter') finish(true);
    };

    overlay.addEventListener('click', onOverlay);
    document.addEventListener('keydown', onKey);
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', onCancel);
    closeBtn?.addEventListener('click', onCancel);

    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    okBtn.focus();
  });
}

document.getElementById('github-update-bml-btn').addEventListener('click', () => {
  const btn = document.getElementById('github-update-bml-btn');
  const checkBtn = document.getElementById('github-check-bml-btn');
  btn.disabled = true;
  if (checkBtn) checkBtn.disabled = true;
  toast('Checking GitHub…', '');
  chrome.runtime.sendMessage({ type: 'BML_GITHUB_CHECK', force: true }, async res => {
    if (chrome.runtime.lastError || !res?.ok) {
      btn.disabled = false;
      if (checkBtn) checkBtn.disabled = false;
      toast(res?.error || chrome.runtime.lastError?.message || 'Check failed', 'err');
      requestGithubStatus();
      return;
    }
    refreshGithubStatusUi(res.meta);
    if (!res.updateAvailable) {
      btn.disabled = false;
      if (checkBtn) checkBtn.disabled = false;
      toast('Already up to date with GitHub', 'ok');
      return;
    }

    const hasLocal = !!(bmlData && bmlData.groups && bmlData.groups.length);
    if (hasLocal) {
      const ok = await bmlConfirmDialog({
        title: 'Update from GitHub',
        okLabel: 'Update from GitHub',
        cancelLabel: 'Keep current',
        bodyHtml:
          '<p>Replace your bookmarklet library with the latest <code>bookmarklets.json</code> from GitHub?</p>' +
          '<p class="bml-confirm-note">URL-group links are preserved. Local edits to scripts will be overwritten.</p>'
      });
      if (!ok) {
        btn.disabled = false;
        if (checkBtn) checkBtn.disabled = false;
        return;
      }
    }

    btn.disabled = true;
    if (checkBtn) checkBtn.disabled = true;
    toast('Updating from GitHub…', '');
    chrome.runtime.sendMessage({ type: 'BML_GITHUB_UPDATE', force: true }, applyRes => {
      btn.disabled = false;
      if (checkBtn) checkBtn.disabled = false;
      if (chrome.runtime.lastError || !applyRes?.ok) {
        toast(applyRes?.error || chrome.runtime.lastError?.message || 'GitHub update failed', 'err');
        requestGithubStatus();
        return;
      }
      refreshGithubStatusUi(applyRes.meta);
      if (applyRes.unchanged && !applyRes.applied) {
        toast('Already up to date with GitHub', 'ok');
        return;
      }
      reloadBmlFromStorage(
        '✓ Updated from GitHub (' + (applyRes.groupCount || 0) + ' group' + ((applyRes.groupCount === 1) ? '' : 's') + ')',
        'ok'
      );
    });
  });
});

function bmlCompareVersionsLocal(a, b) {
  const parse = v => String(v || '0').replace(/^v/i, '').split(/[.+-]/).map(p => parseInt(p, 10) || 0);
  const aa = parse(a);
  const bb = parse(b);
  const len = Math.max(aa.length, bb.length);
  for (let i = 0; i < len; i++) {
    const d = (aa[i] || 0) - (bb[i] || 0);
    if (d) return d;
  }
  return 0;
}

function extUpdateStateLabel(meta) {
  const local = meta?.localVersion || chrome.runtime.getManifest().version;
  if (meta?.lastError) return { text: 'Error', cls: 'err' };
  if (meta?.updateAvailable && meta.remoteVersion) {
    return { text: 'v' + meta.remoteVersion + ' available', cls: 'warn' };
  }
  if (meta?.remoteVersion && bmlCompareVersionsLocal(meta.remoteVersion, local) > 0) {
    return { text: 'Update dismissed', cls: '' };
  }
  if (meta?.remoteVersion || meta?.lastCheckedAt) return { text: 'Up to date', cls: 'ok' };
  return { text: 'v' + local, cls: '' };
}

function formatExtUpdateStatus(meta) {
  const local = meta?.localVersion || chrome.runtime.getManifest().version;
  if (!meta || (!meta.remoteVersion && !meta.lastCheckedAt && !meta.lastError)) {
    return 'Installed v' + local + '. Download a release zip, unzip, then Load unpacked.';
  }
  const bits = ['Installed v' + local];
  if (meta.updateAvailable && meta.remoteVersion) {
    bits.push('GitHub has v' + meta.remoteVersion);
    if (meta.downloadName) bits.push(meta.downloadName);
  } else if (meta.remoteVersion && bmlCompareVersionsLocal(meta.remoteVersion, local) <= 0) {
    bits.push('Latest release v' + meta.remoteVersion);
  }
  if (meta.lastCheckedAt) bits.push('Checked ' + new Date(meta.lastCheckedAt).toLocaleString());
  if (meta.lastError) bits.push(meta.lastError);
  return bits.join(' · ');
}

function refreshExtUpdateUi(meta) {
  const el = document.getElementById('ext-update-status');
  const stateEl = document.getElementById('ext-update-state');
  const card = document.getElementById('ext-update-card');
  const downloadBtn = document.getElementById('ext-update-download-btn');
  const dismissBtn = document.getElementById('ext-update-dismiss-btn');
  if (el) el.textContent = formatExtUpdateStatus(meta);
  const state = extUpdateStateLabel(meta);
  if (stateEl) {
    stateEl.textContent = state.text;
    stateEl.className = 'update-card-state' + (state.cls ? ' ' + state.cls : '');
  }
  if (card) card.classList.toggle('is-attention', !!meta?.updateAvailable);
  if (downloadBtn) {
    const canDownload = !!(meta?.downloadUrl || meta?.releaseUrl);
    downloadBtn.disabled = !canDownload;
    downloadBtn.textContent = meta?.updateAvailable ? 'Download update' : 'Download zip';
    downloadBtn.classList.toggle('primary', !!meta?.updateAvailable);
  }
  if (dismissBtn) {
    const show = !!meta?.updateAvailable;
    dismissBtn.style.display = show ? '' : 'none';
    dismissBtn.disabled = !show;
  }
}

function requestExtUpdateStatus() {
  chrome.runtime.sendMessage({ type: 'BML_EXT_UPDATE_STATUS' }, res => {
    if (chrome.runtime.lastError || !res?.ok) {
      refreshExtUpdateUi({
        localVersion: chrome.runtime.getManifest().version,
        lastError: res?.error || chrome.runtime.lastError?.message || 'Status unavailable'
      });
      return;
    }
    refreshExtUpdateUi(res.meta);
  });
}

document.getElementById('ext-update-check-btn')?.addEventListener('click', () => {
  const btn = document.getElementById('ext-update-check-btn');
  if (btn) btn.disabled = true;
  toast('Checking GitHub Releases…', '');
  chrome.runtime.sendMessage({ type: 'BML_EXT_UPDATE_CHECK' }, res => {
    if (btn) btn.disabled = false;
    if (chrome.runtime.lastError || !res?.ok) {
      toast(res?.error || chrome.runtime.lastError?.message || 'Update check failed', 'err');
      requestExtUpdateStatus();
      return;
    }
    refreshExtUpdateUi(res.meta);
    if (res.updateAvailable) toast('Extension update available: v' + res.meta.remoteVersion, 'ok');
    else toast('Extension is up to date (v' + (res.meta.localVersion || chrome.runtime.getManifest().version) + ')', 'ok');
  });
});

document.getElementById('ext-update-download-btn')?.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'BML_EXT_UPDATE_DOWNLOAD' }, res => {
    if (chrome.runtime.lastError || !res?.ok) {
      toast(res?.error || chrome.runtime.lastError?.message || 'Could not open download', 'err');
      return;
    }
    toast(res.message || 'Download started', 'ok');
  });
});

document.getElementById('ext-update-dismiss-btn')?.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'BML_EXT_UPDATE_DISMISS' }, res => {
    if (chrome.runtime.lastError || !res?.ok) {
      toast(res?.error || chrome.runtime.lastError?.message || 'Dismiss failed', 'err');
      return;
    }
    refreshExtUpdateUi(res.meta);
    toast('Update dismissed until a newer release', 'ok');
  });
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  if (changes[BML_GITHUB_META_KEY]) {
    refreshGithubStatusUi(changes[BML_GITHUB_META_KEY].newValue || null);
  }
  if (changes.bml_extension_update) {
    refreshExtUpdateUi(changes.bml_extension_update.newValue || null);
  }
});

requestGithubStatus();
requestExtUpdateStatus();
