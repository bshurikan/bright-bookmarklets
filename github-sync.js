// github-sync.js - fetch bookmarklets.json from the public GitHub repo.
// Loaded by the service worker (with storage.js + file-link.js).

const BML_GITHUB_OWNER = 'bshurikan';
const BML_GITHUB_REPO = 'bright-bookmarklets';
const BML_GITHUB_BRANCH = 'main';
const BML_GITHUB_PATH = 'bookmarklets.json';
const BML_GITHUB_RAW_URL =
  'https://raw.githubusercontent.com/' +
  BML_GITHUB_OWNER + '/' + BML_GITHUB_REPO + '/' +
  BML_GITHUB_BRANCH + '/' + BML_GITHUB_PATH;
// BML_GITHUB_META_KEY is defined in file-link.js (shared with apply helpers).
const BML_GITHUB_ALARM = 'bml_github_check';
const BML_GITHUB_CHECK_PERIOD_MINUTES = 60 * 24; // daily

function bmlGithubHash(text) {
  // FNV-1a 32-bit - enough to detect remote content changes without crypto.
  let h = 0x811c9dc5;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ('00000000' + (h >>> 0).toString(16)).slice(-8);
}

/** Stable fingerprint of installed library (ignores JSON formatting / urlGroupIds / collapsed). */
function bmlLibraryFingerprint(data, hotkeys) {
  const groups = Array.isArray(data?.groups) ? data.groups : [];
  const normGroups = groups.map(g => ({
    id: g.id || '',
    name: g.name || '',
    emoji: g.emoji || '',
    urlGroupIds: Array.isArray(g.urlGroupIds) ? g.urlGroupIds.slice() : [],
    items: (Array.isArray(g.items) ? g.items : []).map(it => ({
      id: it.id || '',
      name: it.name || '',
      type: it.type || '',
      emoji: it.emoji || '',
      bg: it.bg || '',
      notes: it.notes || '',
      code: (it.config && it.config.code) || ''
    }))
  }));
  const hk = hotkeys && typeof hotkeys === 'object' ? hotkeys : {};
  const normHotkeys = {};
  Object.keys(hk).sort().forEach(k => { normHotkeys[k] = hk[k]; });
  return bmlGithubHash(JSON.stringify({ groups: normGroups, hotkeys: normHotkeys }));
}

async function bmlLocalLibraryFingerprint() {
  const data = await bmlLoadDataAsync();
  const hotkeys = await new Promise(resolve => {
    if (typeof bmlLoadHotkeys === 'function') {
      bmlLoadHotkeys(map => resolve(map || {}));
    } else {
      resolve({});
    }
  });
  return bmlLibraryFingerprint(data, hotkeys);
}

function bmlGetGithubMeta() {
  return new Promise(resolve => {
    chrome.storage.local.get(BML_GITHUB_META_KEY, r => {
      resolve(r[BML_GITHUB_META_KEY] || null);
    });
  });
}

function bmlSetGithubMeta(meta) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [BML_GITHUB_META_KEY]: meta || {} }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(meta);
    });
  });
}

function bmlPreserveUrlGroupIds(incomingGroups, previousGroups) {
  const prev = Array.isArray(previousGroups) ? previousGroups : [];
  const byId = new Map(prev.map(g => [g.id, g]));
  const byName = new Map(prev.map(g => [g.name, g]));
  for (const g of incomingGroups || []) {
    const match = (g.id && byId.get(g.id)) || (g.name && byName.get(g.name));
    if (match && Array.isArray(match.urlGroupIds) && match.urlGroupIds.length) {
      g.urlGroupIds = match.urlGroupIds.slice();
    }
  }
  return incomingGroups;
}

async function bmlLoadDataAsync() {
  return new Promise(resolve => bmlLoadData(stored => resolve(stored || { groups: [] })));
}

async function bmlFetchGithubBookmarkletsText({ etag, force } = {}) {
  const headers = { Accept: 'application/json' };
  if (etag) headers['If-None-Match'] = etag;
  // Force Check/Update: bust raw.githubusercontent.com / browser caches so a
  // just-pushed main is less likely to look "Already up to date".
  let url = BML_GITHUB_RAW_URL;
  if (force) url += (url.includes('?') ? '&' : '?') + 't=' + Date.now();
  const res = await fetch(url, {
    method: 'GET',
    headers,
    cache: 'no-store'
  });
  if (res.status === 304) {
    return { unchanged: true, etag: etag || res.headers.get('etag') || null };
  }
  if (!res.ok) {
    throw new Error('GitHub fetch failed (' + res.status + ')');
  }
  const text = await res.text();
  if (!text || !text.trim()) throw new Error('GitHub returned an empty bookmarklets.json');
  return {
    text,
    etag: res.headers.get('etag') || null,
    unchanged: false
  };
}

/**
 * Check / optionally apply remote bookmarklets.json.
 * @param {{ apply?: boolean, force?: boolean }} opts
 *   apply=false → check only (sets updateAvailable from content hash)
 *   apply=true  → replace local library when remote content hash differs
 *   force=true  → skip If-None-Match (always re-download); still uses content hash
 */
async function bmlSyncBookmarkletsFromGithub(opts = {}) {
  const apply = !!opts.apply;
  const force = !!opts.force;
  const prevMeta = (await bmlGetGithubMeta()) || {};
  const checkedAt = Date.now();

  let remote;
  try {
    remote = await bmlFetchGithubBookmarkletsText({
      etag: (!force && prevMeta.etag) ? prevMeta.etag : undefined,
      force
    });
  } catch (err) {
    const failed = {
      ...prevMeta,
      lastCheckedAt: checkedAt,
      lastError: err.message || String(err),
      source: 'github'
    };
    await bmlSetGithubMeta(failed);
    throw err;
  }

  // Compare GitHub library to what is currently installed - not only the last
  // GitHub-applied hash. Refreshing an older linked file must surface an update.
  const localFingerprint = await bmlLocalLibraryFingerprint();

  if (remote.unchanged) {
    const remoteFingerprint = prevMeta.libraryFingerprint || null;
    const sameAsLocal = !!(remoteFingerprint && remoteFingerprint === localFingerprint);
    const meta = {
      ...prevMeta,
      etag: remote.etag || prevMeta.etag || null,
      lastCheckedAt: checkedAt,
      lastError: null,
      updateAvailable: !sameAsLocal && !!remoteFingerprint,
      source: 'github',
      url: BML_GITHUB_RAW_URL
    };
    await bmlSetGithubMeta(meta);
    return {
      ok: true,
      unchanged: sameAsLocal,
      applied: false,
      updateAvailable: !!meta.updateAvailable,
      meta
    };
  }

  const contentHash = bmlGithubHash(remote.text);
  const payload = bmlParseBookmarkletsJson(remote.text);
  const groupCount = (payload.data.groups || []).length;
  const remoteFingerprint = bmlLibraryFingerprint(payload.data, payload.hotkeys);
  const sameAsLocal = remoteFingerprint === localFingerprint;

  if (!apply) {
    const updateAvailable = !sameAsLocal;
    const meta = {
      ...prevMeta,
      etag: remote.etag || prevMeta.etag || null,
      contentHash,
      remoteHash: contentHash,
      libraryFingerprint: remoteFingerprint,
      lastCheckedAt: checkedAt,
      lastError: null,
      updateAvailable,
      pendingGroupCount: groupCount,
      source: 'github',
      url: BML_GITHUB_RAW_URL
    };
    await bmlSetGithubMeta(meta);
    return { ok: true, unchanged: sameAsLocal, applied: false, updateAvailable, meta, groupCount };
  }

  if (sameAsLocal) {
    // Groups may already match while this install never received the library URL groups.
    await bmlApplyLibraryUrlGroups(payload.urlGroups);
    await bmlMergeLibraryRoots(payload.roots);
    const meta = {
      ...prevMeta,
      etag: remote.etag || prevMeta.etag || null,
      contentHash,
      remoteHash: contentHash,
      libraryFingerprint: remoteFingerprint,
      lastCheckedAt: checkedAt,
      lastError: null,
      updateAvailable: false,
      source: 'github',
      url: BML_GITHUB_RAW_URL
    };
    await bmlSetGithubMeta(meta);
    return { ok: true, unchanged: true, applied: false, meta, groupCount };
  }

  const appliedAt = Date.now();
  const meta = {
    etag: remote.etag || null,
    contentHash,
    remoteHash: contentHash,
    libraryFingerprint: remoteFingerprint,
    lastCheckedAt: checkedAt,
    lastAppliedAt: appliedAt,
    lastError: null,
    updateAvailable: false,
    groupCount,
    source: 'github',
    branch: BML_GITHUB_BRANCH,
    url: BML_GITHUB_RAW_URL
  };

  payload.fileName = 'GitHub (' + BML_GITHUB_BRANCH + ')';
  payload.resultMessage = 'Updated from GitHub (' + groupCount + ' group' + (groupCount === 1 ? '' : 's') + ')';
  payload.skipLinkedMeta = true;
  payload.githubMeta = meta;
  await bmlApplyBookmarkletsPayload(payload);

  return { ok: true, unchanged: false, applied: true, meta, groupCount };
}

async function bmlSeedBundledBookmarkletsIfEmpty() {
  const existing = await bmlLoadDataAsync();
  const url = chrome.runtime.getURL(BML_GITHUB_PATH);
  const res = await fetch(url);
  if (!res.ok) throw new Error('Could not load bundled bookmarklets.json (' + res.status + ')');
  const text = await res.text();
  const payload = bmlParseBookmarkletsJson(text);

  // Always install the shared library URL groups, and seed roots when empty.
  const rootSeed = await bmlSeedUrlConfigIfEmpty(payload.roots, payload.urlGroups);
  const urlGroupApply = await bmlApplyLibraryUrlGroups(payload.urlGroups);
  const rootMerge = await bmlMergeLibraryRoots(payload.roots);

  if (existing?.groups?.length) {
    return {
      seeded: false,
      seededRoots: !!rootSeed?.seededRoots || !!rootMerge?.merged,
      seededUrlGroups: !!rootSeed?.seededGroups || !!urlGroupApply?.applied,
      groupCount: existing.groups.length
    };
  }

  const groupCount = (payload.data.groups || []).length;
  const contentHash = bmlGithubHash(text);
  const libraryFingerprint = bmlLibraryFingerprint(payload.data, payload.hotkeys);

  payload.fileName = 'bookmarklets.json (bundled)';
  payload.resultMessage = 'Loaded shipped bookmarklets';
  payload.skipLinkedMeta = true;
  payload.githubMeta = {
    contentHash,
    remoteHash: contentHash,
    libraryFingerprint,
    lastAppliedAt: Date.now(),
    lastCheckedAt: Date.now(),
    lastError: null,
    updateAvailable: false,
    groupCount,
    source: 'bundled',
    branch: BML_GITHUB_BRANCH,
    url: BML_GITHUB_RAW_URL
  };
  await bmlApplyBookmarkletsPayload(payload);
  return {
    seeded: true,
    seededRoots: !!rootSeed?.seededRoots,
    seededUrlGroups: !!rootSeed?.seededGroups,
    groupCount
  };
}

function bmlEnsureGithubAlarm() {
  if (!chrome.alarms?.create) return;
  chrome.alarms.create(BML_GITHUB_ALARM, {
    delayInMinutes: 1,
    periodInMinutes: BML_GITHUB_CHECK_PERIOD_MINUTES
  });
}
