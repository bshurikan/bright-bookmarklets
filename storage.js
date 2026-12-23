// storage.js - persist bookmarklet payloads in chrome.storage.local.
// chrome.storage.sync silently rejects any single item over 8KB
// (QUOTA_BYTES_PER_ITEM). JS snippets blow past that immediately;
// the UI still updates in memory, then a refresh reloads the last
// successful (smaller) sync write.

const BML_DATA_KEY = 'bml_data';
const BML_PRIVATE_KEY = 'bml_private_data';
const BML_PRIVATE_FILE = 'bookmarklets.private.json';
const BML_HOTKEYS_KEY = 'bml_hotkeys'; // { "1": "itemId", ... "9": "itemId" }
const BML_HOTKEY_SLOTS = 9;

function bmlLoadData(callback) {
  chrome.storage.local.get(BML_DATA_KEY, local => {
    if (local[BML_DATA_KEY] != null) {
      callback(local[BML_DATA_KEY]);
      return;
    }
    chrome.storage.sync.get(BML_DATA_KEY, sync => {
      const data = sync[BML_DATA_KEY];
      if (data) {
        chrome.storage.local.set({ [BML_DATA_KEY]: data });
      }
      callback(data);
    });
  });
}

function bmlSaveData(data, callback) {
  chrome.storage.local.set({ [BML_DATA_KEY]: data }, () => {
    const err = chrome.runtime.lastError || null;
    if (callback) callback(err);
  });
}

function bmlIsPrivateGroup(group) {
  return !!(group && (group.private || String(group.id || '').startsWith('priv-')));
}

function bmlSplitLibrary(data) {
  const groups = Array.isArray(data?.groups) ? data.groups : [];
  const publicGroups = [];
  const privateGroups = [];
  for (const group of groups) {
    if (bmlIsPrivateGroup(group)) privateGroups.push({ ...group, private: true });
    else publicGroups.push(group);
  }
  return {
    publicData: { ...(data || {}), groups: publicGroups },
    privateData: { groups: privateGroups }
  };
}

function bmlMergeLibraries(publicData, privateData) {
  const pub = publicData && typeof publicData === 'object' ? publicData : { groups: [] };
  const publicGroups = (Array.isArray(pub.groups) ? pub.groups : []).filter(group => !bmlIsPrivateGroup(group));
  const privateGroups = (Array.isArray(privateData?.groups) ? privateData.groups : []).map(group => ({ ...group, private: true }));
  return { ...pub, groups: publicGroups.concat(privateGroups) };
}

function bmlLoadPrivateData(callback) {
  chrome.storage.local.get(BML_PRIVATE_KEY, local => {
    callback(local[BML_PRIVATE_KEY] || { groups: [] });
  });
}

function bmlSavePrivateData(data, callback) {
  chrome.storage.local.set({ [BML_PRIVATE_KEY]: data || { groups: [] } }, () => {
    const err = chrome.runtime.lastError || null;
    if (callback) callback(err);
  });
}

/** Public library plus the local private library. GitHub sync keeps using bmlLoadData. */
function bmlLoadLibrary(callback) {
  bmlLoadData(publicData => {
    bmlLoadPrivateData(privateData => {
      callback(bmlMergeLibraries(publicData, privateData));
    });
  });
}

function bmlSaveLibrary(data, callback) {
  const split = bmlSplitLibrary(data);
  bmlSaveData(split.publicData, err => {
    if (err) {
      if (callback) callback(err);
      return;
    }
    bmlSavePrivateData(split.privateData, callback);
  });
}

function bmlLoadHotkeys(callback) {
  chrome.storage.local.get(BML_HOTKEYS_KEY, r => {
    callback(r[BML_HOTKEYS_KEY] || {});
  });
}

function bmlSaveHotkeys(map, callback) {
  chrome.storage.local.set({ [BML_HOTKEYS_KEY]: map || {} }, () => {
    const err = chrome.runtime.lastError || null;
    if (callback) callback(err);
  });
}

/** Assign itemId to slot (1-9). Clears that item from any other slot. Empty itemId clears the slot. */
function bmlAssignHotkeySlot(slot, itemId, callback) {
  const key = String(slot);
  bmlLoadHotkeys(map => {
    const next = { ...map };
    for (const [s, id] of Object.entries(next)) {
      if (id === itemId) delete next[s];
    }
    if (itemId) next[key] = itemId;
    else delete next[key];
    bmlSaveHotkeys(next, err => {
      if (callback) callback(err, next);
    });
  });
}

/** Remove any slots pointing at itemId (e.g. after delete). */
function bmlClearHotkeysForItem(itemId, callback) {
  bmlLoadHotkeys(map => {
    const next = { ...map };
    let changed = false;
    for (const [s, id] of Object.entries(next)) {
      if (id === itemId) { delete next[s]; changed = true; }
    }
    if (!changed) {
      if (callback) callback(null, next);
      return;
    }
    bmlSaveHotkeys(next, err => {
      if (callback) callback(err, next);
    });
  });
}

function bmlFindItemById(data, itemId) {
  if (!data?.groups || !itemId) return null;
  for (const g of data.groups) {
    const item = (g.items || []).find(i => i.id === itemId);
    if (item) return item;
  }
  return null;
}

function bmlSlotForItem(hotkeys, itemId) {
  if (!hotkeys || !itemId) return null;
  for (const [s, id] of Object.entries(hotkeys)) {
    if (id === itemId) return s;
  }
  return null;
}

function bmlResolveTokens(str) {
  return String(str || '')
    .replace(/\{random(?::(\d+))?\}/g, (_, n) => {
      const len = Math.min(64, Math.max(1, parseInt(n || '8', 10) || 8));
      const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let out = '';
      for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
      return out;
    })
    .replace(/\{ts\}/g, () => String(Date.now()))
    .replace(/\{date\}/g, () => new Date().toISOString().slice(0, 10));
}

/** Build navigation URL for path/query/replace/switchroot. Returns null for script or invalid. */
function bmlBuildNavUrl(item, tabUrl) {
  if (!item || item.type === 'script') return null;
  try {
    const page = new URL(tabUrl);
    switch (item.type) {
      case 'path': {
        const path = bmlResolveTokens(item.config?.path || '');
        return page.origin + path;
      }
      case 'query': {
        const q = bmlResolveTokens(item.config?.query || '');
        return tabUrl.includes('?') ? tabUrl + '&' + q : tabUrl + '?' + q;
      }
      case 'replace': {
        const find = item.config?.find;
        if (!find) return null;
        const replaceWith = bmlResolveTokens(item.config?.replaceWith || '');
        return tabUrl.split(find).join(replaceWith);
      }
      case 'switchroot': {
        let targetRoot = bmlResolveTokens((item.config?.targetRoot || '').replace(/\/+$/, ''));
        if (!targetRoot) return null;
        if (!/^https?:\/\//i.test(targetRoot)) targetRoot = 'https://' + targetRoot;
        return targetRoot + page.pathname + page.search + page.hash;
      }
      default:
        return null;
    }
  } catch (_) {
    return null;
  }
}

function bmlStripScriptCode(code) {
  return bmlResolveTokens(code || '').replace(/^javascript:/i, '').trim();
}
