// extension-update.js - check GitHub Releases for a newer extension build.
// Loaded by the service worker (with github-sync.js constants available).

const BML_EXT_META_KEY = 'bml_extension_update';
const BML_GITHUB_RELEASES_API =
  'https://api.github.com/repos/' +
  BML_GITHUB_OWNER + '/' + BML_GITHUB_REPO + '/releases/latest';
const BML_GITHUB_RELEASES_PAGE =
  'https://github.com/' + BML_GITHUB_OWNER + '/' + BML_GITHUB_REPO + '/releases';

function bmlParseVersionParts(version) {
  return String(version || '0')
    .replace(/^v/i, '')
    .split(/[.+-]/)
    .map(part => {
      const n = parseInt(part, 10);
      return Number.isFinite(n) ? n : 0;
    });
}

/** @returns {number} >0 if a newer than b, 0 equal, <0 if a older */
function bmlCompareVersions(a, b) {
  const aa = bmlParseVersionParts(a);
  const bb = bmlParseVersionParts(b);
  const len = Math.max(aa.length, bb.length);
  for (let i = 0; i < len; i++) {
    const d = (aa[i] || 0) - (bb[i] || 0);
    if (d) return d;
  }
  return 0;
}

function bmlGetExtensionUpdateMeta() {
  return new Promise(resolve => {
    chrome.storage.local.get(BML_EXT_META_KEY, r => {
      resolve(r[BML_EXT_META_KEY] || null);
    });
  });
}

function bmlSetExtensionUpdateMeta(meta) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [BML_EXT_META_KEY]: meta || {} }, () => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
        return;
      }
      resolve(meta);
    });
  });
}

function bmlPickReleaseZipAsset(assets) {
  const list = Array.isArray(assets) ? assets : [];
  const named = list.find(a =>
    a && typeof a.name === 'string' &&
    /^bright-bookmarklets-.*\.zip$/i.test(a.name) &&
    a.browser_download_url
  );
  if (named) return named;
  return list.find(a =>
    a && typeof a.name === 'string' &&
    /\.zip$/i.test(a.name) &&
    a.browser_download_url
  ) || null;
}

/**
 * Compare installed manifest version to GitHub latest release.
 * Cannot auto-install unpacked extensions - stores download URL for the UI.
 */
async function bmlCheckExtensionUpdate() {
  const localVersion = chrome.runtime.getManifest().version;
  const checkedAt = Date.now();
  const prev = (await bmlGetExtensionUpdateMeta()) || {};

  let res;
  try {
    res = await fetch(BML_GITHUB_RELEASES_API, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28'
      },
      cache: 'no-store'
    });
  } catch (err) {
    const failed = {
      ...prev,
      localVersion,
      lastCheckedAt: checkedAt,
      lastError: err.message || String(err),
      updateAvailable: false
    };
    await bmlSetExtensionUpdateMeta(failed);
    throw err;
  }

  if (!res.ok) {
    const err = new Error('GitHub releases check failed (' + res.status + ')');
    const failed = {
      ...prev,
      localVersion,
      lastCheckedAt: checkedAt,
      lastError: err.message,
      updateAvailable: false
    };
    await bmlSetExtensionUpdateMeta(failed);
    throw err;
  }

  const data = await res.json();
  const tagName = data.tag_name || data.name || '';
  const remoteVersion = String(tagName).replace(/^v/i, '').trim();
  if (!remoteVersion) {
    const err = new Error('Latest GitHub release has no version tag');
    await bmlSetExtensionUpdateMeta({
      ...prev,
      localVersion,
      lastCheckedAt: checkedAt,
      lastError: err.message,
      updateAvailable: false
    });
    throw err;
  }

  const zip = bmlPickReleaseZipAsset(data.assets);
  const newer = bmlCompareVersions(remoteVersion, localVersion) > 0;
  const dismissed = prev.dismissedVersion &&
    bmlCompareVersions(remoteVersion, prev.dismissedVersion) <= 0;
  const updateAvailable = newer && !dismissed;

  const meta = {
    localVersion,
    remoteVersion,
    tagName: tagName || ('v' + remoteVersion),
    releaseUrl: data.html_url || (BML_GITHUB_RELEASES_PAGE + '/tag/v' + remoteVersion),
    downloadUrl: zip?.browser_download_url || null,
    downloadName: zip?.name || null,
    lastCheckedAt: checkedAt,
    lastError: null,
    updateAvailable,
    dismissedVersion: prev.dismissedVersion || null,
    source: 'github-release'
  };
  await bmlSetExtensionUpdateMeta(meta);
  return { ok: true, updateAvailable, meta };
}

async function bmlDismissExtensionUpdate(version) {
  const prev = (await bmlGetExtensionUpdateMeta()) || {};
  const meta = {
    ...prev,
    dismissedVersion: version || prev.remoteVersion || null,
    updateAvailable: false
  };
  await bmlSetExtensionUpdateMeta(meta);
  return { ok: true, meta };
}

function bmlOpenExtensionDownload(meta) {
  const url = meta?.downloadUrl || meta?.releaseUrl || BML_GITHUB_RELEASES_PAGE;
  return new Promise(resolve => {
    chrome.tabs.create({ url, active: true }, () => {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: chrome.runtime.lastError.message });
        return;
      }
      resolve({
        ok: true,
        url,
        viaZip: !!meta?.downloadUrl,
        message: meta?.downloadUrl
          ? 'Downloading ' + (meta.downloadName || 'extension zip') +
            ' - unzip, then Load unpacked over your current extension folder.'
          : 'Opened the GitHub release page - download the zip, unzip, then Load unpacked.'
      });
    });
  });
}
