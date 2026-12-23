// file-link.js - File System Access handle storage (extension IndexedDB) + apply helpers.
// Loaded by the service worker and file-bridge.html (with storage.js).

const BML_FILE_IDB = 'bml_file_link_db';
const BML_FILE_STORE = 'handles';
const BML_FILE_KEY = 'bookmarklets';
const BML_LINKED_META_KEY = 'bml_linked_file';
const BML_FILE_OP_RESULT_KEY = 'bml_file_op_result';
const BML_GITHUB_META_KEY = 'bml_github_sync';

function bmlIdbReq(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

function bmlOpenFileDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(BML_FILE_IDB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BML_FILE_STORE)) {
        db.createObjectStore(BML_FILE_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

function bmlIsFileHandle(handle) {
  return !!(handle && typeof handle.getFile === 'function');
}

async function bmlStoreFileHandle(handle) {
  if (!bmlIsFileHandle(handle)) {
    throw new Error('Invalid file handle (must pick the file in the extension popup)');
  }
  const db = await bmlOpenFileDb();
  try {
    const tx = db.transaction(BML_FILE_STORE, 'readwrite');
    tx.objectStore(BML_FILE_STORE).put(handle, BML_FILE_KEY);
    await new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to store file handle'));
      tx.onabort = () => reject(tx.error || new Error('Store aborted'));
    });
  } finally {
    db.close();
  }
}

async function bmlGetFileHandle() {
  const db = await bmlOpenFileDb();
  try {
    const tx = db.transaction(BML_FILE_STORE, 'readonly');
    const handle = (await bmlIdbReq(tx.objectStore(BML_FILE_STORE).get(BML_FILE_KEY))) || null;
    if (handle && !bmlIsFileHandle(handle)) {
      // Broken handle from an older content-script transfer - drop it
      db.close();
      await bmlClearFileHandle();
      return null;
    }
    return handle;
  } finally {
    try { db.close(); } catch (_) {}
  }
}

async function bmlClearFileHandle() {
  const db = await bmlOpenFileDb();
  try {
    const tx = db.transaction(BML_FILE_STORE, 'readwrite');
    tx.objectStore(BML_FILE_STORE).delete(BML_FILE_KEY);
    await new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
  await chrome.storage.local.remove(BML_LINKED_META_KEY);
}

async function bmlEnsureFilePermission(handle, mode) {
  const opts = { mode: mode || 'read' };
  if (!handle?.queryPermission || !handle?.requestPermission) return true;
  if ((await handle.queryPermission(opts)) === 'granted') return true;
  if ((await handle.requestPermission(opts)) === 'granted') return true;
  return false;
}

function bmlParseBookmarkletsJson(text) {
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed.groups)) throw new Error('Invalid format - expected { groups: [...] }');
  const {
    hotkeys: importedHotkeys,
    roots: importedRoots,
    urlGroups: importedUrlGroups,
    ...rest
  } = parsed;
  // Keep bookmarklet library storage free of URL-root config.
  delete rest.roots;
  delete rest.urlGroups;
  const cleaned = {};
  if (importedHotkeys && typeof importedHotkeys === 'object') {
    for (const [s, id] of Object.entries(importedHotkeys)) {
      if (typeof bmlFindItemById === 'function' && bmlFindItemById(rest, id)) cleaned[s] = id;
    }
  }
  return {
    data: rest,
    hotkeys: cleaned,
    roots: Array.isArray(importedRoots) ? importedRoots.map(String).map(s => s.trim()).filter(Boolean) : [],
    urlGroups: Array.isArray(importedUrlGroups) ? importedUrlGroups : []
  };
}

/** Add library roots that are not already in Global URL Roots. Never removes user roots. */
function bmlMergeLibraryRoots(roots) {
  return new Promise(resolve => {
    const incoming = Array.isArray(roots) ? roots.map(String).map(s => s.trim()).filter(Boolean) : [];
    if (!incoming.length) {
      resolve({ merged: false });
      return;
    }
    chrome.storage.sync.get(['bml_roots'], r => {
      const current = Array.isArray(r.bml_roots) ? r.bml_roots.slice() : [];
      let merged = false;
      for (const root of incoming) {
        if (!current.includes(root)) {
          current.push(root);
          merged = true;
        }
      }
      if (!merged) {
        resolve({ merged: false });
        return;
      }
      chrome.storage.sync.set({ bml_roots: current }, () => {
        resolve({ merged: true, error: chrome.runtime.lastError || null });
      });
    });
  });
}

/** Install the shared library's URL groups for every user. Extra local groups stay. */
function bmlApplyLibraryUrlGroups(groups) {
  return new Promise(resolve => {
    const incoming = Array.isArray(groups) ? groups.filter(g => g && g.id) : [];
    if (!incoming.length) {
      resolve({ applied: false });
      return;
    }
    chrome.storage.sync.get(['bml_url_groups'], r => {
      const current = Array.isArray(r.bml_url_groups) ? r.bml_url_groups.slice() : [];
      let changed = false;
      for (const group of incoming) {
        const roots = Array.isArray(group.roots) ? group.roots.map(String).map(s => s.trim()).filter(Boolean) : [];
        const next = {
          id: String(group.id),
          name: String(group.name || group.id),
          roots
        };
        if (group.emoji) next.emoji = String(group.emoji);
        if (typeof group.collapsed === 'boolean') next.collapsed = group.collapsed;
        const index = current.findIndex(g => g && g.id === next.id);
        if (index < 0) {
          current.push(next);
          changed = true;
          continue;
        }
        const prev = current[index] || {};
        const sameRoots = JSON.stringify(Array.isArray(prev.roots) ? prev.roots : []) === JSON.stringify(roots);
        if (prev.name !== next.name || !sameRoots || (next.emoji && prev.emoji !== next.emoji)) {
          current[index] = { ...prev, ...next, roots };
          changed = true;
        }
      }
      if (!changed) {
        resolve({ applied: false });
        return;
      }
      chrome.storage.sync.set({ bml_url_groups: current }, () => {
        resolve({ applied: true, error: chrome.runtime.lastError || null });
      });
    });
  });
}

/** Add private-library URL groups that are not already stored. Never removes user groups. */
function bmlMergeUrlGroups(groups) {
  return new Promise(resolve => {
    const incoming = Array.isArray(groups) ? groups.filter(g => g && g.id) : [];
    if (!incoming.length) {
      resolve({ merged: false });
      return;
    }
    chrome.storage.sync.get(['bml_url_groups'], r => {
      const current = Array.isArray(r.bml_url_groups) ? r.bml_url_groups.slice() : [];
      let merged = false;
      for (const group of incoming) {
        const roots = Array.isArray(group.roots) ? group.roots.map(String).map(s => s.trim()).filter(Boolean) : [];
        const existing = current.find(g => g && g.id === group.id);
        if (!existing) {
          current.push({
            id: String(group.id),
            name: String(group.name || group.id),
            roots
          });
          merged = true;
          continue;
        }
        if (!Array.isArray(existing.roots)) existing.roots = [];
        for (const root of roots) {
          if (!existing.roots.includes(root)) {
            existing.roots.push(root);
            merged = true;
          }
        }
      }
      if (!merged) {
        resolve({ merged: false });
        return;
      }
      chrome.storage.sync.set({ bml_url_groups: current }, () => {
        resolve({ merged: true, error: chrome.runtime.lastError || null });
      });
    });
  });
}

function bmlPrivateLibraryContentKey(groups) {
  return JSON.stringify((Array.isArray(groups) ? groups : []).map(group => ({
    id: group?.id || '',
    name: group?.name || '',
    emoji: group?.emoji || '',
    items: (Array.isArray(group?.items) ? group.items : []).map(item => ({
      id: item?.id || '',
      name: item?.name || '',
      type: item?.type || '',
      emoji: item?.emoji || '',
      bg: item?.bg || '',
      description: item?.description || '',
      notes: item?.notes || '',
      config: item?.config || null
    }))
  })));
}

function bmlPreservePrivateGroupSettings(fileGroups, storedGroups) {
  const storedById = new Map((Array.isArray(storedGroups) ? storedGroups : []).map(group => [group.id, group]));
  return fileGroups.map(group => {
    const prev = storedById.get(group.id);
    const next = { ...group, private: true };
    if (prev && Array.isArray(prev.urlGroupIds)) next.urlGroupIds = prev.urlGroupIds.slice();
    if (prev && typeof prev.collapsed === 'boolean') next.collapsed = prev.collapsed;
    return next;
  });
}

function bmlLoadPrivateDataAsync() {
  return new Promise(resolve => bmlLoadPrivateData(resolve));
}

/** Load the local private library from the unpacked extension, if the file is present. */
async function bmlSeedPrivateLibrary() {
  let text = '';
  try {
    const res = await fetch(chrome.runtime.getURL(BML_PRIVATE_FILE));
    if (!res.ok) return { seeded: false };
    text = await res.text();
  } catch (_) {
    return { seeded: false };
  }
  if (!text.trim()) return { seeded: false };
  const payload = bmlParseBookmarkletsJson(text);
  const fileGroups = (payload.data.groups || []).map(group => ({ ...group, private: true }));
  const stored = await bmlLoadPrivateDataAsync();
  const storedGroups = Array.isArray(stored?.groups) ? stored.groups : [];
  // Settings edits such as URL-group toggles live in storage. Reloading the
  // private file on every sidebar open must not put the file's groups back.
  if (storedGroups.length && bmlPrivateLibraryContentKey(storedGroups) === bmlPrivateLibraryContentKey(fileGroups)) {
    await bmlMergeLibraryRoots(payload.roots);
    await bmlMergeUrlGroups(payload.urlGroups);
    return { seeded: false, unchanged: true, groupCount: storedGroups.length };
  }
  const groups = bmlPreservePrivateGroupSettings(fileGroups, storedGroups);
  await new Promise((resolve, reject) => {
    bmlSavePrivateData({ groups }, err => err ? reject(err) : resolve());
  });
  await bmlMergeLibraryRoots(payload.roots);
  await bmlMergeUrlGroups(payload.urlGroups);
  return { seeded: true, groupCount: groups.length };
}

/** Seed Global URL Roots / URL groups from library JSON when storage is empty. */
function bmlSeedUrlConfigIfEmpty(roots, urlGroups) {
  return new Promise(resolve => {
    const incomingRoots = Array.isArray(roots) ? roots.map(String).map(s => s.trim()).filter(Boolean) : [];
    const incomingGroups = Array.isArray(urlGroups) ? urlGroups : [];
    if (!incomingRoots.length && !incomingGroups.length) {
      resolve({ seededRoots: false, seededGroups: false });
      return;
    }
    chrome.storage.sync.get(['bml_roots', 'bml_url_groups'], r => {
      const patch = {};
      let seededRoots = false;
      let seededGroups = false;
      if (!(r.bml_roots || []).length && incomingRoots.length) {
        patch.bml_roots = incomingRoots;
        seededRoots = true;
      }
      if (!(r.bml_url_groups || []).length && incomingGroups.length) {
        patch.bml_url_groups = incomingGroups;
        seededGroups = true;
      }
      if (!Object.keys(patch).length) {
        resolve({ seededRoots, seededGroups });
        return;
      }
      chrome.storage.sync.set(patch, () => {
        resolve({ seededRoots, seededGroups, error: chrome.runtime.lastError || null });
      });
    });
  });
}

function bmlApplyBookmarkletsPayload(payload) {
  const fileName = payload.fileName || 'bookmarklets.json';
  const split = bmlSplitLibrary(payload.data || { groups: [] });
  payload.data = split.publicData;
  return new Promise((resolve, reject) => {
    bmlSaveData(payload.data, err => {
      if (err) return reject(new Error(err.message || String(err)));
      const savePrivate = (next) => {
        if (!split.privateData.groups.length) {
          next();
          return;
        }
        bmlSavePrivateData(split.privateData, privateErr => {
          if (privateErr) reject(new Error(privateErr.message || String(privateErr)));
          else next();
        });
      };
      savePrivate(() => bmlSaveHotkeys(payload.hotkeys, err2 => {
        if (err2) return reject(new Error(err2.message || String(err2)));
        const finish = () => {
          const patch = {
            [BML_FILE_OP_RESULT_KEY]: {
              ok: true,
              message: payload.resultMessage || ('Loaded ' + fileName),
              ts: Date.now()
            }
          };
          // Local file Refresh/Import should re-link; GitHub/bundled seeds should not.
          if (!payload.skipLinkedMeta) {
            patch[BML_LINKED_META_KEY] = { name: fileName, linkedAt: Date.now() };
          }
          if (payload.githubMeta && typeof payload.githubMeta === 'object') {
            patch[BML_GITHUB_META_KEY] = payload.githubMeta;
          }
          chrome.storage.local.set(patch, () => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
              return;
            }
            resolve({ name: fileName });
          });
        };
        // Library URL groups are shared. Install them for every user, then add any new roots.
        bmlSeedUrlConfigIfEmpty(payload.roots, payload.urlGroups)
          .catch(() => ({ seededRoots: false }))
          .then(() => bmlApplyLibraryUrlGroups(payload.urlGroups))
          .catch(() => ({ applied: false }))
          .then(() => bmlMergeLibraryRoots(payload.roots))
          .catch(() => ({ merged: false }))
          .then(finish);
      }));
    });
  });
}

function bmlReportFileOpError(message) {
  return new Promise(resolve => {
    chrome.storage.local.set({
      [BML_FILE_OP_RESULT_KEY]: { ok: false, message: String(message || 'File operation failed'), ts: Date.now() }
    }, () => resolve());
  });
}

async function bmlReadLinkedFileText() {
  const handle = await bmlGetFileHandle();
  if (!handle) {
    const err = new Error('No linked file - use Import first');
    err.code = 'nolink';
    throw err;
  }
  if (!bmlIsFileHandle(handle)) {
    await bmlClearFileHandle();
    const err = new Error('Linked file was invalid - Import again to re-link');
    err.code = 'nolink';
    throw err;
  }
  const perm = handle.queryPermission
    ? await handle.queryPermission({ mode: 'read' })
    : 'granted';
  if (perm !== 'granted') {
    const err = new Error('permission');
    err.code = 'permission';
    err.handle = handle;
    throw err;
  }
  const file = await handle.getFile();
  return { text: await file.text(), name: handle.name || file.name, handle };
}

const BML_OPEN_PICKER_OPTS = {
  types: [{
    description: 'Bookmarklets JSON',
    accept: { 'application/json': ['.json'] }
  }],
  excludeAcceptAllOption: false,
  multiple: false
};
