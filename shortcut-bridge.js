// shortcut-bridge.js - forward Ctrl+Shift+Alt+F/Z from iframes to the top frame.
// Top-frame listeners already handle these keys; iframe focus never reaches them.
(function () {
  if (window === window.top) return;
  if (window.__bmlShortcutBridgeLoaded) return;
  window.__bmlShortcutBridgeLoaded = true;

  function extensionAlive() {
    try { return Boolean(chrome.runtime && chrome.runtime.id); }
    catch (_) { return false; }
  }

  function shortcutAction(e) {
    if (!(e.ctrlKey && e.shiftKey && e.altKey)) return '';
    if (e.code === 'KeyF' || e.key === 'f' || e.key === 'F') return 'nav';
    if (e.code === 'KeyZ' || e.key === 'z' || e.key === 'Z') return 'spsearch';
    return '';
  }

  document.addEventListener('keydown', (e) => {
    const action = shortcutAction(e);
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    if (!extensionAlive()) {
      try { window.top.postMessage({ type: 'BML_SHOW_STALE_PROMPT' }, '*'); } catch (_) {}
      return;
    }
    try {
      chrome.runtime.sendMessage({ type: 'BML_FRAME_SHORTCUT', action }, () => {
        if (chrome.runtime.lastError) {
          try { window.top.postMessage({ type: 'BML_SHOW_STALE_PROMPT' }, '*'); } catch (_) {}
        }
      });
    } catch (_) {
      try { window.top.postMessage({ type: 'BML_SHOW_STALE_PROMPT' }, '*'); } catch (_) {}
    }
  }, true);
})();
