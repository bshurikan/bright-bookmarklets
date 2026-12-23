// background.js - scripting API + keyboard speed-dial (slots 1-9)
// Script return values:
//   { __bmlNavigate: url, __bmlStash? } → go to url, optional stash into page sessionStorage, re-run
//   { __bmlNavigate: url }              → go to url, wait, re-run (max 3 hops)
//   { __bmlWaitNavigate: true }         → wait for next page load, re-run (form POST / in-page nav)
//   { __bmlClickThenWaitNavigate: true }→ click a control in-extension, wait for nav, re-run
//   { __bmlClickSaveAndFinishAt: url }  → click Save and Close, then go to url (no re-run)
//   { __bmlClickSaveAndNavigate: url, __bmlStash? } → Save and Close, go to url, re-run
//   { __bmlClickSaveAndWaitNavigate: true } → Save and Close, wait for natural nav, re-run
//   { __bmlFinishAt: url }              → go to url only (no re-run)
//   { __bmlOpenTabAndRun: url }         → open url in a new tab and run the same script there
//   { __bmlRunOnMatch, __bmlStash? }    → reuse/open matching tab, stash, run; helper may
//                                        return { __bmlResumeCaller, __bmlStash } to continue here
//   { __bmlRunInFrame: true, __bmlFrameUrlIncludes?, __bmlCode? } → run in matching child iframe

importScripts('storage.js', 'file-link.js', 'github-sync.js', 'extension-update.js', 'course-nav-api.js');

function openFileBridge(op) {
  const url = chrome.runtime.getURL('file-bridge.html?op=' + encodeURIComponent(op || 'import'));
  return new Promise(resolve => {
    if (chrome.windows?.create) {
      chrome.windows.create({
        url,
        type: 'popup',
        width: 420,
        height: 260,
        focused: true
      }, win => {
        if (chrome.runtime.lastError || !win) {
          chrome.tabs.create({ url, active: true }, () => resolve({ opened: true, mode: 'tab' }));
          return;
        }
        resolve({ opened: true, mode: 'popup', windowId: win.id });
      });
      return;
    }
    chrome.tabs.create({ url, active: true }, () => resolve({ opened: true, mode: 'tab' }));
  });
}

async function linkFileHandleFromMessage(handle, name) {
  // Handles cannot be transferred from content scripts - reject plain objects.
  if (!bmlIsFileHandle(handle)) {
    return { ok: false, error: 'Handle transfer unsupported - use the Import popup' };
  }
  await bmlStoreFileHandle(handle);
  const fileName = name || handle?.name || 'bookmarklets.json';
  await chrome.storage.local.set({
    [BML_LINKED_META_KEY]: { name: fileName, linkedAt: Date.now() }
  });
  return { ok: true, name: fileName };
}

async function tryRefreshInServiceWorker() {
  const { text, name } = await bmlReadLinkedFileText();
  const payload = bmlParseBookmarkletsJson(text);
  payload.fileName = name;
  payload.resultMessage = 'Refreshed from ' + name;
  await bmlApplyBookmarkletsPayload(payload);
  return { ok: true, applied: true, name };
}

bmlSeedPrivateLibrary().catch(err => {
  console.warn('[Bright Bookmarklets] Private library seed failed:', err?.message || err);
});

chrome.runtime.onInstalled.addListener((details) => {
  bmlEnsureGithubAlarm();
  bmlCheckExtensionUpdate().catch(() => {});
  bmlSeedPrivateLibrary().catch(() => {});
  bmlSeedBundledBookmarkletsIfEmpty()
    .then(seed => {
      if (seed?.seeded || seed?.seededRoots || seed?.seededUrlGroups) {
        // Quiet first seed — options page still opens below on install.
        console.info(
          '[Bright Bookmarklets] Seeded bundled library' +
          (seed.seeded ? (' (' + seed.groupCount + ' groups)') : '') +
          (seed.seededRoots ? ' + global URL roots' : '') +
          (seed.seededUrlGroups ? ' + URL groups' : '')
        );
      }
    })
    .catch(err => {
      console.warn('[Bright Bookmarklets] Bundled seed failed:', err?.message || err);
    })
    .finally(() => {
      if (details.reason === 'install') {
        if (chrome.runtime.openOptionsPage) {
          chrome.runtime.openOptionsPage();
        } else {
          chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
        }
      }
    });
});

chrome.runtime.onStartup.addListener(() => {
  bmlEnsureGithubAlarm();
  bmlCheckExtensionUpdate().catch(() => {});
  bmlSeedPrivateLibrary().catch(() => {});
});

// Keep the sidebar liveness port open. MV3 worker sleep also disconnects it,
// so the content script rechecks chrome.runtime.id before treating that as stale.
chrome.runtime.onConnect.addListener((port) => {
  if (port?.name !== 'bml-alive') return;
});

if (chrome.alarms?.onAlarm) {
  chrome.alarms.onAlarm.addListener((alarm) => {
    if (alarm.name !== BML_GITHUB_ALARM) return;
    bmlSyncBookmarkletsFromGithub({ apply: false })
      .catch(err => console.warn('[Bright Bookmarklets] GitHub library check failed:', err?.message || err));
    bmlCheckExtensionUpdate()
      .catch(err => console.warn('[Bright Bookmarklets] Extension update check failed:', err?.message || err));
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function waitForTabComplete(tabId, { ignoreUrl = null, urlIncludes = null, timeoutMs = 45000 } = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('Timed out waiting for page load'));
    }, timeoutMs);
    function listener(id, info, tab) {
      if (id !== tabId || info.status !== 'complete') return;
      const url = tab?.url || '';
      if (!url || url === 'about:blank') return;
      // Ignore the first complete if it is still the pre-click URL (some sites fire complete early).
      if (ignoreUrl && url.replace(/\/$/, '') === String(ignoreUrl).replace(/\/$/, '')) return;
      if (urlIncludes && !url.includes(urlIncludes)) return;
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(listener);
      resolve(url);
    }
    chrome.tabs.onUpdated.addListener(listener);
  });
}

function createTab(url) {
  return new Promise((resolve, reject) => {
    chrome.tabs.create({ url, active: true }, (tab) => {
      if (chrome.runtime.lastError || !tab?.id) {
        reject(new Error(chrome.runtime.lastError?.message || 'Could not open tab'));
        return;
      }
      resolve(tab);
    });
  });
}

async function openTabAndRun(url, code) {
  const tab = await createTab(url);
  // Prefer CreateCourse, but accept any settled CR page (session may bounce briefly).
  await waitForTabComplete(tab.id, {
    urlIncludes: 'cr.scs.uoguelph.ca',
    timeoutMs: 90000
  });
  await sleep(1000);
  return runScript(tab.id, code, 0, { fresh: true });
}

function queryTabs(queryInfo) {
  return new Promise((resolve) => {
    chrome.tabs.query(queryInfo || {}, (tabs) => resolve(tabs || []));
  });
}

async function findTabByUrlIncludes(urlIncludes) {
  if (!urlIncludes) return null;
  const tabs = await queryTabs({});
  return tabs.find((t) => t?.id && typeof t.url === 'string' && t.url.includes(urlIncludes)) || null;
}

async function injectStash(tabId, stashKey, stash) {
  if (!stash) return;
  const key = stashKey || 'bml_map_course_run';
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      args: [key, stash],
      func: (k, payload) => {
        try {
          sessionStorage.setItem(k, JSON.stringify(payload || {}));
        } catch (_) {}
      }
    });
  } catch (e) {
    console.warn('[Bookmarklets] stash inject failed:', e?.message || e);
  }
}

async function ensureTabAtUrl(tabId, navigateUrl, urlIncludes) {
  let tab = null;
  try { tab = await chrome.tabs.get(tabId); } catch (_) {}
  const current = tab?.url || '';
  const target = String(navigateUrl || '');
  const onHost = urlIncludes ? current.includes(urlIncludes) : true;
  const onTarget = target
    ? (current.replace(/\/$/, '') === target.replace(/\/$/, '') || current.startsWith(target.replace(/\/$/, '')))
    : onHost;

  if (target && !onTarget) {
    const waitPromise = waitForTabComplete(tabId, {
      urlIncludes: urlIncludes || null,
      timeoutMs: 90000
    });
    await navigateTab(tabId, target);
    try { await waitPromise; } catch (e) {
      console.warn('[Bookmarklets] ensureTabAtUrl wait:', e?.message || e);
    }
    await sleep(800);
    return;
  }
  await sleep(400);
}

function navigateTab(tabId, url) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      reject(new Error('Timed out waiting for page load'));
    }, 45000);
    function listener(id, info) {
      if (id === tabId && info.status === 'complete') {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    }
    chrome.tabs.onUpdated.addListener(listener);
    chrome.tabs.update(tabId, { url }, () => {
      if (chrome.runtime.lastError) {
        clearTimeout(timer);
        chrome.tabs.onUpdated.removeListener(listener);
        reject(new Error(chrome.runtime.lastError.message));
      }
    });
  });
}

function clickSaveAndClose(tabId) {
  return chrome.scripting.executeScript({
    target: { tabId },
    func: () => {
      const labelOf = el => (el.textContent || '').replace(/\s+/g, ' ').trim();
      const buttons = [
        ...document.querySelectorAll('d2l-floating-buttons button.d2l-button, d2l-floating-buttons button[primary]'),
        ...document.querySelectorAll('button.d2l-button, button[primary]')
      ];
      const save =
        buttons.find(b => labelOf(b) === 'Save and Close' && !b.disabled && b.hasAttribute('primary')) ||
        buttons.find(b => labelOf(b) === 'Save and Close' && !b.disabled);
      if (!save) return { ok: false, error: 'Save and Close not found' };
      save.scrollIntoView({ block: 'center', behavior: 'instant' });
      save.focus();
      save.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      save.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
      save.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
      save.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
      save.click();
      return { ok: true };
    },
    world: 'MAIN'
  }).then(results => results?.[0]?.result);
}

function clickNamedControl(tabId, names, selector) {
  return chrome.scripting.executeScript({
    target: { tabId },
    args: [Array.isArray(names) ? names : [names || 'Create'], selector || ''],
    func: (names, selector) => {
      const norm = (v) => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
      const wants = names.map(norm);
      let el = selector ? document.querySelector(selector) : null;
      if (!el) {
        const nodes = [...document.querySelectorAll('input[type="submit"],input[type="button"],button')];
        el = nodes.find((n) => n.type !== 'hidden' && wants.includes(norm(n.value || n.textContent || '')));
      }
      if (!el) return { ok: false, error: 'control not found: ' + wants.join('|') };
      try {
        if (el.form && typeof el.form.requestSubmit === 'function') {
          el.form.requestSubmit(el);
          return { ok: true, via: 'requestSubmit', label: norm(el.value || el.textContent || '') };
        }
      } catch (_) {}
      el.click();
      return { ok: true, via: 'click', label: norm(el.value || el.textContent || '') };
    },
    world: 'MAIN'
  }).then(results => results?.[0]?.result);
}

function executeBookmarkletCode(target, code, fresh, world) {
  return chrome.scripting.executeScript({
    target,
    world,
    args: [code, !!fresh],
    func: async (c, isFresh) => {
      try {
        // User-initiated runs only — hop/resume re-entries leave this unset
        if (isFresh) {
          try { window.__bmlFreshRun = true; } catch (_) {}
        }
        // eslint-disable-next-line no-eval
        const out = eval(c);
        return out && typeof out.then === 'function' ? await out : out;
      } catch (e) {
        const message = String(e && e.message || e);
        console.error('[Bookmarklets] Script error:', e);
        return { __bmlError: message, __bmlEvalBlocked: /Trusted Type|Evaluating a string as JavaScript|unsafe-eval|Content Security Policy/i.test(message) };
      }
    }
  }).then(results => results?.[0]?.result);
}

function bundledBookmarkletFile(code) {
  // Gmail blocks eval, and the extension CSP also blocks eval in the isolated world.
  // This private tool ships as an extension file so Chrome can inject it directly.
  if (String(code || '').includes('bml-bandcamp-gmail')) return 'bandcamp-gmail.js';
  return '';
}

async function runBundledBookmarklet(tabId, file) {
  const results = await chrome.scripting.executeScript({
    target: { tabId },
    files: [file],
    world: 'ISOLATED'
  });
  const result = results?.[0]?.result;
  return result && typeof result.then === 'function' ? await result : result;
}

async function runScriptOnce(tabId, code, { fresh = false } = {}) {
  // Page scripts such as CourseLink need the page world.
  const main = await executeBookmarkletCode({ tabId }, code, fresh, 'MAIN');
  if (!main?.__bmlEvalBlocked) return main;
  const file = bundledBookmarkletFile(code);
  if (!file) return { __bmlError: main.__bmlError };
  try {
    return await runBundledBookmarklet(tabId, file);
  } catch (e) {
    return { __bmlError: String(e && e.message || e) };
  }
}

async function runScript(tabId, code, depth = 0, { fresh = false } = {}) {
  const result = await runScriptOnce(tabId, code, { fresh });
  if (result?.__bmlError) {
    throw new Error(result.__bmlError);
  }

  // Save then land on a known URL - frame stays alive because the page script does not click Save
  if (result?.__bmlClickSaveAndFinishAt) {
    const clicked = await clickSaveAndClose(tabId);
    if (!clicked?.ok) {
      console.warn('[Bookmarklets] Save click failed:', clicked?.error);
    }
    await sleep(1200); // let Brightspace begin its post-save navigation
    await navigateTab(tabId, result.__bmlClickSaveAndFinishAt);
    return result;
  }

  // Save, navigate, then continue the same script (multi-step CourseLink flows)
  if (result?.__bmlClickSaveAndNavigate) {
    const clicked = await clickSaveAndClose(tabId);
    if (!clicked?.ok) {
      console.warn('[Bookmarklets] Save click failed:', clicked?.error);
    }
    await sleep(1200);
    const stash = result.__bmlStash || null;
    await navigateTab(tabId, result.__bmlClickSaveAndNavigate);
    await sleep(800);
    if (stash) {
      const stashKey = result.__bmlStashKey || 'bml_map_course_run';
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          world: 'MAIN',
          args: [stashKey, stash],
          func: (key, payload) => {
            try {
              sessionStorage.setItem(key, JSON.stringify(payload || {}));
            } catch (_) {}
          }
        });
      } catch (e) {
        console.warn('[Bookmarklets] stash inject failed:', e?.message || e);
      }
      await sleep(200);
    }
    return runScript(tabId, code, depth + 1);
  }

  // Save and Close, then wait for Brightspace's own navigation (e.g. back to course home)
  if (result?.__bmlClickSaveAndWaitNavigate) {
    let priorUrl = result.__bmlFromUrl || '';
    try {
      const tab = await chrome.tabs.get(tabId);
      priorUrl = priorUrl || tab?.url || '';
    } catch (_) {}

    const waitPromise = waitForTabComplete(tabId, {
      ignoreUrl: priorUrl || null,
      timeoutMs: 60000
    });
    const clicked = await clickSaveAndClose(tabId);
    if (!clicked?.ok) {
      console.warn('[Bookmarklets] Save click failed:', clicked?.error);
    }
    try {
      await waitPromise;
    } catch (e) {
      console.warn('[Bookmarklets] saveWaitNavigate:', e?.message || e);
    }
    await sleep(800);
    const stash = result.__bmlStash || null;
    if (stash) {
      const stashKey = result.__bmlStashKey || 'bml_map_course_run';
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          world: 'MAIN',
          args: [stashKey, stash],
          func: (key, payload) => {
            try {
              sessionStorage.setItem(key, JSON.stringify(payload || {}));
            } catch (_) {}
          }
        });
      } catch (e) {
        console.warn('[Bookmarklets] stash inject failed:', e?.message || e);
      }
      await sleep(200);
    }
    return runScript(tabId, code, depth + 1);
  }

  if (result?.__bmlFinishAt) {
    // Go home now. (Widget Save→/list races are handled by content.js + tabs.onUpdated.)
    // Do NOT poll for 20s - Copy Announcement and similar stay on the same URL.
    const home = result.__bmlFinishAt;
    try {
      const tab = await chrome.tabs.get(tabId);
      const url = tab?.url || '';
      if (/\/d2l\/home\/\d+/.test(url) && url.replace(/\/$/, '') === String(home).replace(/\/$/, '')) {
        return result;
      }
    } catch (_) {}
    await navigateTab(tabId, home);
    return result;
  }

  // Spawn another mapping in a new tab. Must await — MV3 service workers die if this
  // is fire-and-forget, which left users with only the toast and no new tab.
  if (result?.__bmlOpenTabAndRun) {
    try {
      await openTabAndRun(result.__bmlOpenTabAndRun, code);
    } catch (e) {
      console.warn('[Bookmarklets] openTabAndRun:', e?.message || e);
      throw e;
    }
    return result;
  }

  // Run the same script on a matching helper tab (reuse if open), then optionally resume caller.
  // Example: Map Course looks up a site name via CourseLink waffle search on Quick Eval.
  if (result?.__bmlRunOnMatch) {
    const spec = result.__bmlRunOnMatch;
    const urlIncludes = spec.urlIncludes || '';
    const navigateUrl = spec.navigateUrl || '';
    const stashKey = result.__bmlStashKey || 'bml_map_course_run';
    const stash = result.__bmlStash || null;
    const callerTabId = tabId;

    let helper = urlIncludes ? await findTabByUrlIncludes(urlIncludes) : null;
    if (!helper?.id) {
      if (!navigateUrl) throw new Error('__bmlRunOnMatch needs navigateUrl when no matching tab exists');
      helper = await createTab(navigateUrl);
      await waitForTabComplete(helper.id, { urlIncludes: urlIncludes || null, timeoutMs: 90000 });
      await sleep(800);
    } else {
      try { await chrome.tabs.update(helper.id, { active: true }); } catch (_) {}
      await ensureTabAtUrl(helper.id, navigateUrl, urlIncludes);
    }

    await injectStash(helper.id, stashKey, stash);
    await sleep(200);
    const helperResult = await runScript(helper.id, code, 0);

    if (helperResult?.__bmlResumeCaller) {
      const resumeStash = helperResult.__bmlStash || stash;
      try { await chrome.tabs.update(callerTabId, { active: true }); } catch (_) {}
      await injectStash(callerTabId, stashKey, resumeStash);
      await sleep(200);
      return runScript(callerTabId, code, depth + 1);
    }
    return helperResult || result;
  }

  // Helper tab finished a side task — surface to parent runScript (no further hops here)
  if (result?.__bmlResumeCaller) {
    return result;
  }

  // Multi-step CourseLink bookmarklets (Ares Removal, Map Course, etc.) need several hops
  if (depth >= 12) return result;

  if (result?.__bmlClickThenWaitNavigate || result?.__bmlWaitNavigate) {
    let priorUrl = result.__bmlFromUrl || '';
    try {
      const tab = await chrome.tabs.get(tabId);
      priorUrl = priorUrl || tab?.url || '';
    } catch (_) {}

    let alreadyMoved = false;
    try {
      const tab = await chrome.tabs.get(tabId);
      const now = tab?.url || '';
      if (priorUrl && now && now.replace(/\/$/, '') !== String(priorUrl).replace(/\/$/, '')) {
        alreadyMoved = true;
      }
    } catch (_) {}

    if (!alreadyMoved) {
      // Attach listener first. Page scripts may delayed-click; clickThenWait is a backup.
      const waitPromise = waitForTabComplete(tabId, {
        ignoreUrl: priorUrl || null,
        // Course Creation Tool Create POST often takes 20-40s+ before Authenticate lands
        timeoutMs: 120000
      });
      if (result.__bmlClickThenWaitNavigate) {
        // Don't await forever - submit often destroys the frame before executeScript returns.
        clickNamedControl(
          tabId,
          result.__bmlClickNames || ['Create'],
          result.__bmlClickSelector || ''
        ).then((clicked) => {
          if (clicked && clicked.ok === false) {
            console.warn('[Bookmarklets] clickThenWait:', clicked.error);
          }
        }).catch((e) => console.warn('[Bookmarklets] clickThenWait failed:', e?.message || e));
      }
      try {
        await waitPromise;
      } catch (e) {
        console.warn('[Bookmarklets] waitNavigate:', e?.message || e);
      }
    }
    await sleep(500);
    // Same-origin hops usually keep sessionStorage, but re-seed when the script
    // handed us an explicit stash (e.g. Course Roll Over stage=offset).
    if (result.__bmlStash) {
      await injectStash(tabId, result.__bmlStashKey || 'bml_map_course_run', result.__bmlStash);
      await sleep(200);
    }
    return runScript(tabId, code, depth + 1);
  }

  if (result?.__bmlNavigate) {
    const stash = result.__bmlStash || null;
    await navigateTab(tabId, result.__bmlNavigate);
    // Layout builder widgets mount after document complete
    // Announcements / widgets can mount a beat after document complete
    await sleep(800);
    // Cross-origin navigations (and login redirects) can strip the hash — re-seed
    // sessionStorage on the destination so bookmarklets can continue without stalling.
    if (stash) {
      const stashKey = result.__bmlStashKey || 'bml_map_course_run';
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          world: 'MAIN',
          args: [stashKey, stash],
          func: (key, payload) => {
            try {
              sessionStorage.setItem(key, JSON.stringify(payload || {}));
            } catch (_) {}
          }
        });
      } catch (e) {
        console.warn('[Bookmarklets] stash inject failed:', e?.message || e);
      }
      await sleep(200);
    }
    return runScript(tabId, code, depth + 1);
  }

  // Run script inside a matching child iframe (e.g. cross-origin LTI tools like Respondus)
  if (result?.__bmlRunInFrame) {
    const pattern = String(result.__bmlFrameUrlIncludes || '').toLowerCase();
    const frameCode = typeof result.__bmlCode === 'string' && result.__bmlCode ? result.__bmlCode : code;
    const runFrames = (world) => chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      world,
      args: [frameCode, pattern],
      func: async (c, pat) => {
        if (window === window.top) return { __bmlSkipped: true };
        const href = String(location.href || '').toLowerCase();
        if (pat && !href.includes(pat)) return { __bmlSkipped: true };
        try {
          window.__bmlInFrame = true;
          // eslint-disable-next-line no-eval
          const out = eval(c);
          return out && typeof out.then === 'function' ? await out : out;
        } catch (e) {
          const message = String(e && e.message || e);
          console.error('[Bookmarklets] Frame script error:', e);
          return { __bmlError: message, __bmlEvalBlocked: /Trusted Type|Evaluating a string as JavaScript|unsafe-eval|Content Security Policy/i.test(message) };
        }
      }
    });
    const frameResults = await runFrames('MAIN');
    const matched = (frameResults || []).map(r => r?.result).find(r => r && !r.__bmlSkipped);
    if (matched?.__bmlError) {
      throw new Error(matched.__bmlError);
    }
    return matched || { __bmlFrameNotFound: true };
  }

  return result;
}

function executeBookmarkletOnTab(tab, item) {
  if (!tab?.id || !item) {
    return Promise.reject(new Error('No tab or bookmarklet'));
  }

  if (item.type === 'script') {
    const stripped = bmlStripScriptCode(item.config?.code || '');
    if (!stripped) return Promise.reject(new Error('Empty script'));
    return runScript(tab.id, stripped, 0, { fresh: true });
  }

  const url = bmlBuildNavUrl(item, tab.url || '');
  if (!url) return Promise.reject(new Error('Could not build URL'));
  return chrome.tabs.update(tab.id, { url });
}

function runHotkeySlot(slot) {
  bmlLoadHotkeys(hotkeys => {
    const itemId = hotkeys[String(slot)];
    if (!itemId) {
      console.info('[Bookmarklets] Hotkey slot', slot, 'is empty - assign one in Settings');
      return;
    }
    bmlLoadLibrary(data => {
      const item = bmlFindItemById(data || { groups: [] }, itemId);
      if (!item) {
        console.warn('[Bookmarklets] Hotkey slot', slot, 'points to a missing bookmarklet');
        bmlClearHotkeysForItem(itemId);
        return;
      }
      chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
        if (!tab?.id) return;
        if (item.type === 'script' && tab.url && /^(chrome|edge|about|devtools):/i.test(tab.url)) {
          console.warn('[Bookmarklets] Cannot run scripts on this page');
          return;
        }
        executeBookmarkletOnTab(tab, item).catch(e => {
          console.error('[Bookmarklets] Hotkey failed:', e);
        });
      });
    });
  });
}

async function bmlOpenCourseNavOnActiveTab(toggle) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'BML_OPEN_COURSE_NAV', toggle: !!toggle });
    return;
  } catch (_) {}
  const origin = await bmlNavResolveOrigin(tab.url);
  const fallback = await chrome.tabs.create({ url: origin.replace(/\/$/, '') + '/d2l/home', active: true });
  if (!fallback?.id) return;
  await bmlNavWaitTabComplete(fallback.id, 20000);
  try {
    await chrome.tabs.sendMessage(fallback.id, { type: 'BML_OPEN_COURSE_NAV' });
  } catch (e) {
    console.warn('[Bookmarklets] Navigator could not open on this page:', e);
  }
}

chrome.commands.onCommand.addListener((command) => {
  if (command === 'open-course-nav') {
    bmlOpenCourseNavOnActiveTab(true).catch(e => console.error('[Bookmarklets] Navigator hotkey failed:', e));
    return;
  }
  const m = /^run-bookmarklet-(\d)$/.exec(command);
  if (m) runHotkeySlot(m[1]);
});

// If a bookmarklet stashed a finish URL, force course home when Brightspace
// lands on Manage Homepages (/list) after Save and Close.
chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status !== 'complete' || !tab?.url) return;
  if (!/\/homepages\/\d+\/list/.test(tab.url)) return;
  chrome.storage.local.get('bml_finish_home', r => {
    const home = r.bml_finish_home;
    if (!home) return;
    chrome.storage.local.remove('bml_finish_home');
    chrome.tabs.update(tabId, { url: home });
  });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'EXECUTE_SCRIPT') {
    runScript(sender.tab.id, msg.code, 0, { fresh: true })
      .then(() => sendResponse({ ok: true }))
      .catch(e => sendResponse({ ok: false, error: e.message }));
    return true;
  }

  if (msg.type === 'EXECUTE_SCRIPT_NEW_TAB') {
    chrome.tabs.create({ url: msg.url }, (tab) => {
      if (chrome.runtime.lastError || !tab) {
        sendResponse({ ok: false, error: chrome.runtime.lastError?.message || 'Could not open tab' });
        return;
      }
      const listener = (tabId, info) => {
        if (tabId === tab.id && info.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(listener);
          runScript(tab.id, msg.code, 0, { fresh: true })
            .then(() => sendResponse({ ok: true }))
            .catch(e => sendResponse({ ok: false, error: e.message }));
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
    });
    return true;
  }

  if (msg.type === 'BML_ENSURE_PRIVATE_LIBRARY') {
    bmlSeedPrivateLibrary()
      .then(result => sendResponse({ ok: true, ...result }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_OPEN_COURSE_NAV') {
    bmlOpenCourseNavOnActiveTab(!!msg.toggle)
      .then(() => sendResponse({ ok: true }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_FRAME_SHORTCUT') {
    const tabId = sender.tab?.id;
    if (!tabId) {
      sendResponse({ ok: false, error: 'No tab for shortcut' });
      return false;
    }
    const topMsg = msg.action === 'spsearch'
      ? { type: 'BML_RUN_SP_SEARCH' }
      : { type: 'BML_OPEN_COURSE_NAV', toggle: true };
    chrome.tabs.sendMessage(tabId, topMsg, { frameId: 0 })
      .then(() => sendResponse({ ok: true }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_NAV_SEARCH') {
    bmlNavSearch(msg.query, msg.hintUrl)
      .then(res => sendResponse({ ok: true, ...res }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_NAV_RESOLVE') {
    bmlNavResolveOus(msg.lines || [], msg.hintUrl)
      .then(res => sendResponse({ ok: true, ...res }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_NAV_CODES') {
    bmlNavResolveCodes(msg.lines || [], msg.semester || '', msg.hintUrl)
      .then(res => sendResponse({ ok: true, ...res }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_NAV_OPEN') {
    bmlNavOpenUrls(msg)
      .then(res => sendResponse(res))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_NAV_CLOSE_CL') {
    bmlNavCloseCourseLinkTabs(msg.origin)
      .then(res => sendResponse(res))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_NAV_SAVE_ALIAS') {
    bmlNavSaveAlias(msg.alias, msg.ou)
      .then(aliases => sendResponse({ ok: true, aliases }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_NAV_WHOAMI') {
    bmlNavWhoami(msg.hintUrl)
      .then(res => sendResponse({ ok: true, ...res }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'OPEN_SHORTCUTS_PAGE') {
    chrome.tabs.create({ url: 'chrome://extensions/shortcuts' });
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'OPEN_OPTIONS_PAGE') {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      chrome.tabs.create({ url: chrome.runtime.getURL('options.html') });
    }
    sendResponse({ ok: true });
    return false;
  }

  if (msg.type === 'BML_LINK_FILE') {
    linkFileHandleFromMessage(msg.handle, msg.name)
      .then(res => sendResponse(res))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_FILE_IMPORT') {
    openFileBridge('import')
      .then(res => sendResponse({ ok: true, ...res }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_FILE_REFRESH') {
    tryRefreshInServiceWorker()
      .then(res => sendResponse(res))
      .catch(err => {
        if (err?.code === 'permission' || /No linked file/i.test(err?.message || '')) {
          openFileBridge('refresh')
            .then(res => sendResponse({ ok: true, ...res, bridged: true }))
            .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
          return;
        }
        openFileBridge('refresh')
          .then(res => sendResponse({ ok: true, ...res, bridged: true }))
          .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
      });
    return true;
  }

  if (msg.type === 'BML_GET_LINKED_META') {
    chrome.storage.local.get(BML_LINKED_META_KEY, r => {
      sendResponse({ ok: true, meta: r[BML_LINKED_META_KEY] || null });
    });
    return true;
  }

  if (msg.type === 'BML_GITHUB_STATUS') {
    bmlGetGithubMeta()
      .then(meta => sendResponse({ ok: true, meta, url: BML_GITHUB_RAW_URL }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_GITHUB_CHECK') {
    bmlSyncBookmarkletsFromGithub({ apply: false, force: !!msg.force })
      .then(res => sendResponse(res))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_GITHUB_UPDATE') {
    bmlSyncBookmarkletsFromGithub({ apply: true, force: !!msg.force })
      .then(res => sendResponse(res))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_EXT_UPDATE_STATUS') {
    bmlGetExtensionUpdateMeta()
      .then(meta => sendResponse({
        ok: true,
        meta: meta || {
          localVersion: chrome.runtime.getManifest().version,
          updateAvailable: false
        }
      }))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_EXT_UPDATE_CHECK') {
    bmlCheckExtensionUpdate()
      .then(res => sendResponse(res))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_EXT_UPDATE_DOWNLOAD') {
    Promise.resolve(msg.meta ? msg.meta : bmlGetExtensionUpdateMeta())
      .then(meta => bmlOpenExtensionDownload(meta))
      .then(res => sendResponse(res))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }

  if (msg.type === 'BML_EXT_UPDATE_DISMISS') {
    bmlDismissExtensionUpdate(msg.version)
      .then(res => sendResponse(res))
      .catch(e => sendResponse({ ok: false, error: e.message || String(e) }));
    return true;
  }
});
