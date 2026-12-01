(() => {
  const params = new URLSearchParams(location.search);
  const op = params.get('op') === 'refresh' ? 'refresh' : 'import';
  const title = document.getElementById('title');
  const blurb = document.getElementById('blurb');
  const action = document.getElementById('action');
  const status = document.getElementById('status');

  const setStatus = (msg, kind) => {
    status.textContent = msg || '';
    status.className = kind || '';
  };

  const closeSoon = () => setTimeout(() => { try { window.close(); } catch (_) {} }, 700);

  if (op === 'import') {
    title.textContent = 'Link bookmarklets.json';
    blurb.textContent = 'Pick the file to link for Refresh. Prefer “Allow on every visit” if Chrome asks.';
    action.textContent = 'Choose JSON file';
  }

  async function runImport() {
    if (typeof showOpenFilePicker !== 'function') {
      throw new Error('File System Access API unavailable in this Chrome');
    }
    const [handle] = await showOpenFilePicker(BML_OPEN_PICKER_OPTS);
    await bmlStoreFileHandle(handle);
    const file = await handle.getFile();
    const payload = bmlParseBookmarkletsJson(await file.text());
    payload.fileName = handle.name || file.name;
    payload.resultMessage = 'Linked + loaded ' + payload.fileName;
    await bmlApplyBookmarkletsPayload(payload);
    return payload.fileName;
  }

  async function runRefresh() {
    let handle = await bmlGetFileHandle();
    if (!handle || typeof handle.getFile !== 'function') {
      if (handle) await bmlClearFileHandle();
      setStatus('No valid linked file - choose bookmarklets.json to link.', '');
      action.textContent = 'Choose JSON file';
      throw Object.assign(new Error('nolink'), { code: 'nolink' });
    }
    const allowed = await bmlEnsureFilePermission(handle, 'read');
    if (!allowed) {
      setStatus('Access expired - choose the JSON file again.', '');
      action.textContent = 'Choose JSON file';
      throw Object.assign(new Error('denied'), { code: 'nolink' });
    }
    const file = await handle.getFile();
    const payload = bmlParseBookmarkletsJson(await file.text());
    payload.fileName = handle.name || file.name;
    payload.resultMessage = 'Refreshed from ' + payload.fileName;
    await bmlApplyBookmarkletsPayload(payload);
    return payload.fileName;
  }

  async function finishOk(name, verb) {
    setStatus('✓ ' + verb + ': ' + name, 'ok');
    closeSoon();
  }

  action.addEventListener('click', async () => {
    action.disabled = true;
    setStatus(op === 'refresh' ? 'Reading…' : 'Opening picker…', '');
    try {
      if (op === 'import') {
        await finishOk(await runImport(), 'Linked');
        return;
      }
      try {
        await finishOk(await runRefresh(), 'Refreshed');
      } catch (err) {
        if (err?.code === 'nolink') {
          await finishOk(await runImport(), 'Linked');
          return;
        }
        throw err;
      }
    } catch (err) {
      if (err?.name === 'AbortError') {
        setStatus('Cancelled', '');
        action.disabled = false;
        return;
      }
      const msg = err?.message || String(err);
      await bmlReportFileOpError(msg);
      setStatus(msg, 'err');
      action.disabled = false;
    }
  });

  // Quiet path: if permission already granted, refresh without an extra click.
  if (op === 'refresh') {
    (async () => {
      try {
        const handle = await bmlGetFileHandle();
        if (!handle) return;
        const perm = handle.queryPermission
          ? await handle.queryPermission({ mode: 'read' })
          : 'granted';
        if (perm !== 'granted') return;
        action.disabled = true;
        setStatus('Reading…', '');
        await finishOk(await runRefresh(), 'Refreshed');
      } catch (_) {
        action.disabled = false;
        setStatus('Click Refresh now to re-authorize the file.', '');
      }
    })();
  }
})();
