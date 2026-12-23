// course-nav-api.js - live CourseLink / Brightspace LP lookups for the navigator.
// Loaded by the service worker. Uses the signed-in browser session (admin APIs).

const BML_NAV_DEFAULT_ORIGIN = 'https://courselink.uoguelph.ca';
const BML_NAV_ORIGIN_KEY = 'bml_nav_origin';
const BML_NAV_ALIASES_KEY = 'bml_nav_aliases';
const BML_NAV_PREFS_KEY = 'bml_nav_prefs';

const BML_NAV_SEED_ALIASES = {
  'dev_cedmunds': '60777',
  'dev_dleonvel': '86708',
  'PLUM Project': '963300',
  'PLUM Project NCE': '1095352',
  'Chop Shop: Templates and Tools': '124805',
  'Sports Management Demo': '963300',
  'Press Books Repository': '964685',
  'Principles Equitable (Staff)': '789270',
  'Principles of Equitable Staff Recruitment': '789270',
  'Principles Equitable (Faculty)': '950057',
  'Principles of Equitable Faculty Recruitment': '950057',
  'Sexual and GBVS (Students)': '636152',
  'Sexual and GBVS (Staff+)': '687851',
  'Quality Engineering - Beg W27': '1099915',
  'Quality Engineering - Int W27': '1102740',
  'Quality Engineering - Adv W27': '1102742',
  'Financing of Education in Ontario W27': '1099904',
  'DepartSmart 2027-2028': '1106487',
  'Re-Entry 2027-2028': '1106493',
  'Inquire F26': '1045933',
  'Inquire': '1045933',
  'Quality Engineering - Beg F26': '1056236',
  'Quality Engineering - Int F26': '1056239',
  'Quality Engineering - Adv F26': '1056242',
  'Intro School Board Admin F26': '1055645',
  'Principles of Belonging F26': '1055639',
  'Principles of Equi Staff F26': '1055641',
  'DepartSmart 2026-2027': '1041353',
  'Re-Entry 2026-2027': '1041352',
  'Identity and Unconscious Bias F26': '1055642',
  'Quality Engineering - Beg S26': '1038302',
  'Quality Engineering - Int S26': '1038305',
  'Quality Engineering - Adv S26': '1038308',
  'Communications Management S26': '1046174',
  'Principles of Belong CaCoI S26': '1046181',
  'Identity and Unconscious Bias S26': '1046183',
  'Op Resource Management W26': '1004052',
  'Principles of Belonging W26': '1006296',
  'Principles of Equi Staff W26': '1022550',
  'Identity and Unconscious Bias W26': '1006297'
};

const bmlNavVersionCache = { origin: '', lp: '', at: 0 };
const bmlNavCourseTypeCache = { origin: '', id: '3', at: 0 };
const bmlNavNeedleCache = new Map();
const bmlNavEnrollCache = { origin: '', at: 0, courses: [] };
const BML_NAV_CACHE_MS = 5 * 60 * 1000;
let bmlNavCreatedTabId = null;

function bmlNavPageOrigin() {
  try {
    if (typeof location !== 'undefined' && location.origin) return location.origin;
  } catch (_) {}
  return '';
}

function bmlNavCanUseTabs() {
  return typeof chrome !== 'undefined' && !!(chrome.tabs && chrome.scripting);
}

function bmlNavStorageGet(keys) {
  return new Promise(resolve => chrome.storage.local.get(keys, resolve));
}

function bmlNavStorageSet(obj) {
  return new Promise(resolve => chrome.storage.local.set(obj, resolve));
}

function bmlNavLooksLikeJson(text) {
  const s = String(text || '').trim();
  return s.startsWith('{') || s.startsWith('[');
}

function bmlNavParseJson(text) {
  try { return JSON.parse(text); } catch (_) { return null; }
}

async function bmlNavResolveOrigin(hintUrl) {
  const stored = await bmlNavStorageGet([BML_NAV_ORIGIN_KEY]);
  const fromHint = bmlNavOriginFromUrl(hintUrl);
  if (fromHint) {
    if (stored[BML_NAV_ORIGIN_KEY] !== fromHint) {
      await bmlNavStorageSet({ [BML_NAV_ORIGIN_KEY]: fromHint });
    }
    return fromHint;
  }
  if (stored[BML_NAV_ORIGIN_KEY]) return stored[BML_NAV_ORIGIN_KEY];

  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    const origin = bmlNavOriginFromUrl(tab.url);
    if (origin) {
      await bmlNavStorageSet({ [BML_NAV_ORIGIN_KEY]: origin });
      return origin;
    }
  }

  const sync = await new Promise(resolve => chrome.storage.sync.get(['bml_roots', 'bml_url_groups'], resolve));
  const roots = [...(sync.bml_roots || [])];
  for (const g of (sync.bml_url_groups || [])) {
    for (const root of (g.roots || [])) roots.push(root);
  }
  const preferred = roots.find(r => /courselink|d2l|brightspace|uoguelph/i.test(r)) || roots[0];
  if (preferred) {
    const host = String(preferred).replace(/^\*\./, '').replace(/\.\*$/, '');
    if (host && !host.includes('*')) return 'https://' + host.replace(/:\d+$/, '');
  }
  return BML_NAV_DEFAULT_ORIGIN;
}

function bmlNavOriginFromUrl(url) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return '';
    if (/\/d2l\b/i.test(u.pathname) || /courselink|brightspace|d2l/i.test(u.hostname)) {
      return u.origin;
    }
  } catch (_) {}
  return '';
}

function bmlNavIsCourseLinkUrl(url, origin) {
  try {
    const u = new URL(url);
    if (origin && u.origin === origin) return /\/d2l\b/i.test(u.pathname) || u.hostname === new URL(origin).hostname;
    return /courselink\.uoguelph\.ca$/i.test(u.hostname) || /\/d2l\b/i.test(u.pathname);
  } catch (_) {
    return false;
  }
}

async function bmlNavFindCourseLinkTab(origin) {
  const tabs = await chrome.tabs.query({});
  const host = (() => { try { return new URL(origin).hostname; } catch (_) { return ''; } })();
  const scored = tabs
    .filter(t => t.id && t.url && bmlNavIsCourseLinkUrl(t.url, origin))
    .sort((a, b) => {
      const ah = (() => { try { return new URL(a.url).hostname === host ? 1 : 0; } catch (_) { return 0; } })();
      const bh = (() => { try { return new URL(b.url).hostname === host ? 1 : 0; } catch (_) { return 0; } })();
      return bh - ah;
    });
  return scored[0] || null;
}

async function bmlNavEnsureCourseLinkTab(origin) {
  const existing = await bmlNavFindCourseLinkTab(origin);
  if (existing) return existing;
  const tab = await chrome.tabs.create({ url: origin.replace(/\/$/, '') + '/d2l/home', active: false });
  bmlNavCreatedTabId = tab.id;
  await bmlNavWaitTabComplete(tab.id, 20000);
  return tab;
}

function bmlNavWaitTabComplete(tabId, timeoutMs) {
  return new Promise(resolve => {
    const start = Date.now();
    const check = () => {
      chrome.tabs.get(tabId, tab => {
        if (chrome.runtime.lastError || !tab) { resolve(false); return; }
        if (tab.status === 'complete') { resolve(true); return; }
        if (Date.now() - start > timeoutMs) { resolve(false); return; }
        setTimeout(check, 200);
      });
    };
    check();
  });
}

async function bmlNavFetchViaTab(tabId, url) {
  const run = async (world) => {
    const [{ result } = {}] = await chrome.scripting.executeScript({
      target: { tabId },
      world,
      func: async (fetchUrl) => {
        try {
          const r = await fetch(fetchUrl, {
            credentials: 'include',
            headers: { Accept: 'application/json' }
          });
          const text = await r.text();
          return { ok: r.ok, status: r.status, text, finalUrl: r.url };
        } catch (e) {
          return { ok: false, status: 0, text: '', error: String(e && e.message || e) };
        }
      },
      args: [url]
    });
    return result || { ok: false, status: 0, text: '', error: 'No result from CourseLink tab' };
  };
  try {
    return await run('MAIN');
  } catch (_) {
    return run('ISOLATED');
  }
}

async function bmlNavRawFetch(origin, path) {
  const url = origin.replace(/\/$/, '') + path;
  const pageOrigin = bmlNavPageOrigin();
  if (pageOrigin && pageOrigin === origin) {
    try {
      const r = await fetch(url, {
        credentials: 'include',
        headers: { Accept: 'application/json' }
      });
      const text = await r.text();
      return { ok: r.ok, status: r.status, text };
    } catch (e) {
      return { ok: false, status: 0, text: '', error: String(e && e.message || e) };
    }
  }
  try {
    const r = await fetch(url, {
      credentials: 'include',
      headers: { Accept: 'application/json' }
    });
    const text = await r.text();
    if (r.ok && bmlNavLooksLikeJson(text)) {
      return { ok: true, status: r.status, text };
    }
    if ((r.status === 401 || r.status === 403 || !bmlNavLooksLikeJson(text))) {
      // Cookie / SameSite: fall through to a CourseLink tab
    } else if (!r.ok) {
      return { ok: false, status: r.status, text };
    }
  } catch (_) {}

  if (!bmlNavCanUseTabs()) {
    return { ok: false, status: 0, text: '', error: 'Could not reach CourseLink.' };
  }
  const tab = await bmlNavEnsureCourseLinkTab(origin);
  if (!tab?.id) return { ok: false, status: 0, text: '', error: 'No CourseLink tab' };
  return bmlNavFetchViaTab(tab.id, url);
}

async function bmlNavApiGet(origin, path) {
  const raw = await bmlNavRawFetch(origin, path);
  if (!raw.ok) {
    const err = new Error(bmlNavHttpError(raw));
    err.status = raw.status;
    err.body = raw.text;
    throw err;
  }
  const data = bmlNavParseJson(raw.text);
  if (data == null) {
    const err = new Error('CourseLink returned a login page. Sign in, then search again.');
    err.code = 'login';
    throw err;
  }
  return data;
}

function bmlNavHttpError(raw) {
  if (raw.error) return raw.error;
  if (raw.status === 401 || raw.status === 403) return 'CourseLink API denied this request. Sign in as an admin and retry.';
  if (raw.status === 404) return 'Not found';
  if (raw.status === 429) return 'CourseLink rate-limited the search. Wait a moment and retry.';
  if (!raw.status) return 'Could not reach CourseLink.';
  return 'CourseLink API error (' + raw.status + ')';
}

async function bmlNavLpVersion(origin) {
  if (bmlNavVersionCache.origin === origin && bmlNavVersionCache.lp && Date.now() - bmlNavVersionCache.at < 30 * 60 * 1000) {
    return bmlNavVersionCache.lp;
  }
  const fallbacks = ['1.62', '1.61', '1.59', '1.53', '1.49', '1.46'];
  try {
    const versions = await bmlNavApiGet(origin, '/d2l/api/versions/');
    const list = Array.isArray(versions) ? versions : [];
    const lp = list.find(v => String(v.ProductCode || '').toLowerCase() === 'lp');
    if (lp?.LatestVersion) {
      bmlNavVersionCache.origin = origin;
      bmlNavVersionCache.lp = String(lp.LatestVersion);
      bmlNavVersionCache.at = Date.now();
      return bmlNavVersionCache.lp;
    }
  } catch (e) {
    if (e && (e.code === 'login' || e.status === 401 || e.status === 403)) throw e;
  }
  for (const ver of fallbacks) {
    try {
      await bmlNavApiGet(origin, '/d2l/api/lp/' + ver + '/users/whoami');
      bmlNavVersionCache.origin = origin;
      bmlNavVersionCache.lp = ver;
      bmlNavVersionCache.at = Date.now();
      return ver;
    } catch (_) {}
  }
  return '1.49';
}

function bmlNavVerNum(ver) {
  const n = parseFloat(String(ver || '0'));
  return Number.isFinite(n) ? n : 0;
}

async function bmlNavCourseTypeId(origin, ver) {
  if (bmlNavCourseTypeCache.origin === origin && Date.now() - bmlNavCourseTypeCache.at < 30 * 60 * 1000) {
    return bmlNavCourseTypeCache.id;
  }
  try {
    const types = await bmlNavApiGet(origin, '/d2l/api/lp/' + ver + '/outypes/');
    const list = Array.isArray(types) ? types : (types.Items || []);
    const hit = list.find(t => /course\s*offering/i.test(t.Name || t.Code || ''));
    if (hit && (hit.Id || hit.Identifier)) {
      bmlNavCourseTypeCache.origin = origin;
      bmlNavCourseTypeCache.id = String(hit.Id || hit.Identifier);
      bmlNavCourseTypeCache.at = Date.now();
      return bmlNavCourseTypeCache.id;
    }
  } catch (_) {}
  bmlNavCourseTypeCache.origin = origin;
  bmlNavCourseTypeCache.id = '3';
  bmlNavCourseTypeCache.at = Date.now();
  return '3';
}

function bmlNavPageItems(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.Items)) return data.Items;
  if (Array.isArray(data.Objects)) return data.Objects;
  return [];
}

function bmlNavNextBookmark(data) {
  if (!data) return '';
  const paging = data.PagingInfo;
  if (paging && typeof paging === 'object') {
    // Brightspace uses HasMoreItems. HasMore is kept as a fallback only.
    if (paging.HasMoreItems || paging.HasMore) return paging.Bookmark || '';
    return '';
  }
  if (typeof paging === 'string' && paging) return paging;
  if (data.Next) return data.Next;
  return '';
}

async function bmlNavPaged(origin, path, { maxPages = 4, maxItems = 80, onPage } = {}) {
  const items = [];
  let bookmark = '';
  let nextUrl = '';
  for (let i = 0; i < maxPages && items.length < maxItems; i++) {
    let pagePath = path;
    if (nextUrl) {
      try {
        const u = new URL(nextUrl, origin);
        pagePath = u.pathname + u.search;
      } catch (_) {
        pagePath = path;
      }
    } else if (bookmark) {
      pagePath += (path.includes('?') ? '&' : '?') + 'bookmark=' + encodeURIComponent(bookmark);
    }
    const data = await bmlNavApiGet(origin, pagePath);
    const pageItems = bmlNavPageItems(data);
    items.push(...pageItems);
    if (typeof onPage === 'function' && pageItems.length) onPage(pageItems, items);
    const next = bmlNavNextBookmark(data);
    if (!next) break;
    if (/^https?:/i.test(next) || next.startsWith('/')) {
      nextUrl = next;
      bookmark = '';
    } else {
      bookmark = next;
      nextUrl = '';
    }
  }
  return items.slice(0, maxItems);
}

function bmlNavNormCourse(raw, extra = {}) {
  if (!raw) return null;
  const id = String(raw.Identifier || raw.OrgUnit?.Id || raw.Id || raw.id || extra.id || '');
  if (!id) return null;
  const name = raw.Name || raw.OrgUnit?.Name || extra.name || '';
  const code = raw.Code || raw.OrgUnit?.Code || extra.code || '';
  const typeName = raw.Type?.Name || raw.OrgUnit?.Type?.Name || extra.typeName || '';
  const typeId = String(raw.Type?.Id || raw.OrgUnit?.Type?.Id || extra.typeId || '');
  const isActive = raw.IsActive ?? raw.Access?.IsActive ?? extra.isActive;
  const lastAccessed = raw.Access?.LastAccessed || extra.lastAccessed || '';
  const semester = raw.Semester?.Name || raw.Semester?.Code || extra.semester || '';
  const startDate = raw.StartDate || raw.OrgUnit?.StartDate || extra.startDate || '';
  return {
    id,
    name: String(name || ''),
    code: String(code || ''),
    typeName: String(typeName || ''),
    typeId,
    isActive: isActive !== false,
    lastAccessed,
    semester,
    startDate: startDate ? String(startDate) : '',
    alias: extra.alias || ''
  };
}

function bmlNavLooksLikeCourse(course, courseTypeId) {
  if (!course) return false;
  if (courseTypeId && course.typeId && course.typeId === String(courseTypeId)) return true;
  if (/course\s*offering/i.test(course.typeName)) return true;
  if (!course.typeId && !course.typeName) return true;
  return false;
}

async function bmlNavGetByOu(origin, ver, ou) {
  const id = String(ou || '').trim();
  if (!/^\d+$/.test(id)) return null;
  const missing = { id, name: 'OU ' + id, code: '', typeName: '', typeId: '', isActive: true, lastAccessed: '', semester: '', startDate: '', alias: '', missing: true };
  try {
    const course = await bmlNavApiGet(origin, '/d2l/api/lp/' + ver + '/courses/' + id);
    return bmlNavNormCourse(course);
  } catch (e) {
    // 403 happens when this number is some other org unit, such as a group, not a course the user can open.
    if (e.status && e.status !== 404 && e.status !== 403) throw e;
  }
  try {
    const ouInfo = await bmlNavApiGet(origin, '/d2l/api/lp/' + ver + '/orgstructure/' + id);
    return bmlNavNormCourse(ouInfo);
  } catch (e) {
    if (e.status === 404 || e.status === 403) return missing;
    throw e;
  }
}

async function bmlNavLoadAliases() {
  const stored = await bmlNavStorageGet([BML_NAV_ALIASES_KEY]);
  return { ...BML_NAV_SEED_ALIASES, ...(stored[BML_NAV_ALIASES_KEY] || {}) };
}

function bmlNavTokens(query) {
  return String(query || '')
    .replace(/[*\-_]+/g, ' ')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/(\d)([A-Za-z])/g, '$1 $2')
    .toUpperCase()
    .split(/\s+/)
    .map(s => s.trim())
    .filter(Boolean);
}

function bmlNavParseQuery(query) {
  const tokens = bmlNavTokens(query);
  const raw = String(query || '').trim();
  const semester = tokens.find(t => /^[FWS]\d{2}$/.test(t)) || '';
  const number = tokens.find(t => /^\d{3,4}[A-Z]{0,2}$/.test(t)) || '';
  const subject = tokens.find(t => /^[A-Z]{3,8}$/.test(t) && t !== semester) || '';
  const ou = /^\d{5,}$/.test(raw) ? raw : '';
  const extras = tokens.filter(t => t !== subject && t !== number && t !== semester);
  return { raw, tokens, semester, subject, number, extras, ou };
}

// OLP offering codes are numeric, sometimes with a section suffix: 1003007 or 1003007-02.
function bmlNavParseOlpCode(value) {
  const m = String(value || '').trim().match(/^(\d{5,8})(?:[-_](\d{2}))?$/);
  if (!m) return null;
  return { number: m[1], section: m[2] || '' };
}

function bmlNavOlpCodeParts(course) {
  const hay = String(course?.code || '');
  let m = hay.match(/(?:^|[^0-9])(\d{5,8})[-_](\d{2})(?:[^0-9]|$)/);
  if (m) return { number: m[1], section: m[2] };
  // Sectioned OLP offerings use DEOL02 rather than a hyphenated suffix.
  m = hay.match(/(?:^|[^0-9])(\d{5,8})(?:[_-][A-Z0-9]+)*?[_-](?:DE)?OL(\d{2})(?:[^0-9]|$)/i);
  if (m) return { number: m[1], section: m[2] };
  m = hay.match(/(?:^|[^0-9])(\d{5,8})(?:[^0-9]|$)/);
  if (!m) return null;
  return { number: m[1], section: '' };
}

function bmlNavCourseMatchesOlp(course, olp) {
  if (!course || !olp) return false;
  const parts = bmlNavOlpCodeParts(course);
  if (!parts || parts.number !== olp.number) return false;
  if (olp.section) return parts.section === olp.section;
  // A bare code such as 1003007 should not take 1003007-02 when the unsuffixed offering exists.
  return !parts.section;
}

function bmlNavNeedleKey(origin, kind, query) {
  return [origin, kind, String(query || '').toUpperCase()].join('|');
}

function bmlNavCacheGet(key) {
  const hit = bmlNavNeedleCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > BML_NAV_CACHE_MS) {
    bmlNavNeedleCache.delete(key);
    return null;
  }
  return hit;
}

function bmlNavCacheSet(key, courses, complete) {
  bmlNavNeedleCache.set(key, {
    at: Date.now(),
    complete: !!complete,
    courses: (courses || []).slice()
  });
}

function bmlNavInstantResults(query, hintUrl) {
  const parsed = bmlNavParseQuery(query);
  if (!parsed.raw || parsed.ou) return null;
  const origin = bmlNavOriginFromUrl(hintUrl) || bmlNavPageOrigin() || BML_NAV_DEFAULT_ORIGIN;
  const cached = bmlNavCachedCoursesForQuery(origin, parsed);
  if (!cached.courses.length && !cached.complete) return null;
  return {
    origin,
    results: bmlNavFilterSort(cached.courses, parsed, BML_NAV_SEED_ALIASES),
    complete: cached.complete
  };
}

function bmlNavCachedCoursesForQuery(origin, parsed) {
  const keys = [];
  if (parsed.subject && parsed.number) {
    keys.push(bmlNavNeedleKey(origin, 'code', parsed.subject + '_' + parsed.number));
    keys.push(bmlNavNeedleKey(origin, 'name', parsed.subject + '*' + parsed.number));
    keys.push(bmlNavNeedleKey(origin, 'query', bmlNavRecentQueryNeedle(parsed.subject + '_' + parsed.number)));
    if (parsed.raw && parsed.raw !== parsed.subject + '*' + parsed.number) {
      keys.push(bmlNavNeedleKey(origin, 'name', parsed.raw));
    }
  } else if (parsed.number) {
    keys.push(bmlNavNeedleKey(origin, 'code', parsed.number));
    keys.push(bmlNavNeedleKey(origin, 'query', bmlNavRecentQueryNeedle(parsed.number)));
    keys.push(bmlNavNeedleKey(origin, 'name', parsed.number));
  } else if (parsed.subject) {
    keys.push(bmlNavNeedleKey(origin, 'code', parsed.subject));
    keys.push(bmlNavNeedleKey(origin, 'name', parsed.subject));
    keys.push(bmlNavNeedleKey(origin, 'query', bmlNavRecentQueryNeedle(parsed.raw || parsed.subject)));
    if (parsed.raw && parsed.raw.toUpperCase() !== parsed.subject) {
      keys.push(bmlNavNeedleKey(origin, 'name', parsed.raw));
    }
  } else {
    const joined = parsed.tokens.join(' ');
    const compact = parsed.tokens.join('_');
    if (parsed.raw || joined) keys.push(bmlNavNeedleKey(origin, 'name', parsed.raw || joined));
    if (compact) keys.push(bmlNavNeedleKey(origin, 'code', compact));
    if (parsed.raw || joined) keys.push(bmlNavNeedleKey(origin, 'query', bmlNavRecentQueryNeedle(parsed.raw || joined)));
  }
  const digitToken = parsed.tokens.find(t => /^\d{5,}$/.test(t));
  if (digitToken) keys.push(bmlNavNeedleKey(origin, 'code', digitToken));
  const map = new Map();
  let complete = keys.length > 0;
  for (const key of keys) {
    const hit = bmlNavCacheGet(key);
    if (!hit || !hit.complete) complete = false;
    if (!hit) continue;
    for (const course of hit.courses) {
      if (course?.id) map.set(course.id, course);
    }
  }
  return { courses: [...map.values()], complete: complete && map.size > 0 };
}

function bmlNavNormText(value) {
  return String(value || '')
    .replace(/\*/g, ' ')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function bmlNavAliasHits(course, aliases) {
  const hits = [];
  for (const [alias, ou] of Object.entries(aliases || {})) {
    if (String(ou) === String(course.id)) hits.push(alias);
  }
  if (course.alias) hits.push(course.alias);
  return hits;
}

function bmlNavTokenInHay(hay, compact, token) {
  if (!token) return true;
  if (/^\d{3,4}[A-Z]{0,2}$/.test(token)) {
    const num = token.replace(/[A-Z]+$/, '');
    const re = new RegExp('(?:^|[^0-9])' + num + '(?:[^0-9]|$)');
    return re.test(hay) || re.test(compact);
  }
  if (/^[FWS]\d{2}$/.test(token)) {
    const re = new RegExp('(?:^|[^A-Z0-9])' + token + '(?:[^A-Z0-9]|$)');
    return re.test(hay) || compact.includes(token);
  }
  if (/^[A-Z]{2,3}$/.test(token)) {
    // DE should match DE01, not DEV.
    const re = new RegExp('(?:^|[^A-Z])' + token + '(?:$|[^A-Z])');
    return re.test(hay);
  }
  return hay.includes(token) || compact.includes(token);
}

function bmlNavMatchesTokens(course, tokens, aliases, query) {
  if (!tokens.length) return true;
  const q = String(query || '').trim();
  if (/^\d{3,}$/.test(q) && String(course.id) === q) return true;
  const hay = bmlNavNormText([course.code, course.name, course.semester, ...bmlNavAliasHits(course, aliases)].join(' '));
  const compact = hay.replace(/\s+/g, '');
  return tokens.every(t => bmlNavTokenInHay(hay, compact, t));
}

function bmlNavSemesterCodeFromText(value) {
  const hay = bmlNavNormText(value);
  if (!hay) return '';
  let m = hay.match(/\b([FWS])(\d{2})\b/);
  if (m) return m[1] + m[2];
  m = hay.match(/(\d{3,4})([FWS])(\d{2})\b/);
  if (m) return m[2] + m[3];
  m = hay.match(/\b(FALL|WINTER|SUMMER)\s+(\d{4}|\d{2})\b/);
  if (m) return m[1][0] + (m[2].length === 4 ? m[2].slice(-2) : m[2]);
  m = hay.match(/\b(\d{4})\s+(FALL|WINTER|SUMMER)\b/);
  if (m) return m[2][0] + m[1].slice(-2);
  return '';
}

function bmlNavSemesterRank(course) {
  const code = bmlNavCourseSemesterCode(course);
  if (!code) return -1;
  const year = parseInt(code.slice(1), 10);
  // Latest term first within a calendar year: F, then S, then W. Newer years first.
  const term = code[0] === 'F' ? 3 : code[0] === 'S' ? 2 : 1;
  return year * 10 + term;
}

function bmlNavStartTime(course) {
  const t = Date.parse(course?.startDate || '');
  return Number.isFinite(t) ? t : 0;
}

function bmlNavRecentStartIso(months = 18) {
  const start = new Date();
  start.setMonth(start.getMonth() - months);
  return start.toISOString();
}

function bmlNavRecentQueryNeedle(needle) {
  return String(needle || '') + '|since:' + bmlNavRecentStartIso().slice(0, 10);
}

function bmlNavCourseSemesterCode(course) {
  return bmlNavSemesterCodeFromText([course?.code, course?.name, course?.semester].join(' '));
}

function bmlNavCourseHay(course) {
  return bmlNavNormText([course?.code, course?.name, course?.semester].join(' '));
}

function bmlNavIsDistanceOffering(course) {
  const hay = bmlNavCourseHay(course);
  // DE / DE01 and OLP offerings are the distance courses this navigator is for.
  // DEV is a separate sandbox prefix and should not count as DE.
  return /(?:^|[^A-Z])(?:OLP|DE\d{0,2})(?:[^A-Z]|$)/.test(hay);
}

function bmlNavMatchScore(course, tokens, query, aliases) {
  const code = bmlNavNormText(course.code);
  const name = bmlNavNormText(course.name);
  const aliasHay = bmlNavAliasHits(course, aliases).map(bmlNavNormText).join(' ');
  const q = bmlNavNormText(query);
  const codeCompact = code.replace(/\s+/g, '');
  const qCompact = q.replace(/\s+/g, '');
  let score = 0;
  if (String(course.id) === String(query || '').trim()) score += 1200;
  if (code === q || codeCompact === qCompact) score += 1000;
  if (code.startsWith(q) || codeCompact.startsWith(qCompact)) score += 420;
  if (tokens.length && tokens.every(t => code.includes(t))) score += 320;
  if (tokens.length && tokens.every(t => name.includes(t))) score += 90;
  if (tokens.length && tokens.every(t => aliasHay.includes(t))) score += 140;

  const subject = tokens.find(t => /^[A-Z]{2,}$/.test(t));
  const number = tokens.find(t => /^\d{3,4}[A-Z]{0,2}$/.test(t));
  if (subject && number) {
    const pair = new RegExp(subject + '\\s*' + number);
    if (pair.test(code) || pair.test(name) || pair.test(aliasHay)) score += 520;
  }

  for (const t of tokens) {
    const i = code.indexOf(t);
    if (i === 0) score += 50;
    else if (i > 0) score += Math.max(0, 24 - i);
    else if (name.includes(t)) score += 8;
  }

  if (/^DEV(\s|$)/.test(code) || /^DEV /.test(code) || /^DEV_/.test(String(course.code || '').toUpperCase())) {
    score -= 280;
  }
  return score;
}

function bmlNavMatchTier(score) {
  if (score >= 800) return 3;
  if (score >= 500) return 2;
  if (score >= 300) return 1;
  return 0;
}

function bmlNavSortResults(results, tokens, query, aliases) {
  return results.slice().sort((a, b) => {
    const sa = bmlNavMatchScore(a, tokens, query, aliases);
    const sb = bmlNavMatchScore(b, tokens, query, aliases);
    const tierDiff = bmlNavMatchTier(sb) - bmlNavMatchTier(sa);
    if (tierDiff) return tierDiff;
    const distDiff = Number(bmlNavIsDistanceOffering(b)) - Number(bmlNavIsDistanceOffering(a));
    if (distDiff) return distDiff;
    const startDiff = bmlNavStartTime(b) - bmlNavStartTime(a);
    if (startDiff && bmlNavStartTime(a) && bmlNavStartTime(b)) return startDiff;
    const semDiff = bmlNavSemesterRank(b) - bmlNavSemesterRank(a);
    if (semDiff) return semDiff;
    if (sb !== sa) return sb - sa;
    return String(a.code || a.name || '').localeCompare(String(b.code || b.name || ''), undefined, { sensitivity: 'base' });
  });
}

async function bmlNavSearchOrgField(origin, ver, courseTypeId, field, query, opts = {}) {
  const q = encodeURIComponent(query);
  const type = encodeURIComponent(courseTypeId);
  const param = field === 'name' ? 'orgUnitName' : 'orgUnitCode';
  const path = '/d2l/api/lp/' + ver + '/orgstructure/?orgUnitType=' + type + '&' + param + '=' + q;
  const items = await bmlNavPaged(origin, path, {
    maxPages: opts.maxPages || 12,
    maxItems: opts.maxItems || 300,
    onPage: opts.onPage
  });
  return items
    .map(item => bmlNavNormCourse(item))
    .filter(course => bmlNavLooksLikeCourse(course, courseTypeId));
}

async function bmlNavSearchQueryRoute(origin, ver, query, opts = {}) {
  if (bmlNavVerNum(ver) < 1.61) return [];
  const needle = String(query || '').toUpperCase();
  if (!needle) return [];
  const ids = [];
  let path = '/d2l/api/lp/' + ver + '/courses/query?searchText=' + encodeURIComponent(needle);
  if (opts.startDateBegin) path += '&startDateBegin=' + encodeURIComponent(opts.startDateBegin);
  try {
    const items = await bmlNavPaged(
      origin,
      path,
      { maxPages: opts.maxPages || 4, maxItems: opts.maxItems || 120 }
    );
    for (const item of items) {
      const id = typeof item === 'object' ? (item.Identifier || item.OrgUnitId || item.Id) : item;
      if (id) ids.push(String(id));
    }
  } catch (e) {
    if (e.status !== 404) throw e;
  }
  const unique = [...new Set(ids)].slice(0, opts.maxItems || 120);
  const courses = [];
  const chunk = 8;
  for (let i = 0; i < unique.length; i += chunk) {
    const part = unique.slice(i, i + chunk);
    const got = await Promise.all(part.map(id => bmlNavGetByOu(origin, ver, id).catch(() => null)));
    for (const course of got) if (course) courses.push(course);
    if (opts.onPage) opts.onPage(courses);
  }
  return courses;
}

async function bmlNavLoadEnrollments(origin, ver, courseTypeId) {
  if (bmlNavEnrollCache.origin === origin && Date.now() - bmlNavEnrollCache.at < BML_NAV_CACHE_MS) {
    return bmlNavEnrollCache.courses.slice();
  }
  const path = '/d2l/api/lp/' + ver + '/enrollments/myenrollments/?orgUnitTypeId=' +
    encodeURIComponent(courseTypeId) + '&canAccess=true';
  try {
    const items = await bmlNavPaged(origin, path, { maxPages: 6, maxItems: 200 });
    const courses = items.map(item => bmlNavNormCourse(item)).filter(Boolean);
    bmlNavEnrollCache.origin = origin;
    bmlNavEnrollCache.at = Date.now();
    bmlNavEnrollCache.courses = courses;
    return courses.slice();
  } catch (_) {
    return [];
  }
}

function bmlNavFilterSort(courses, parsed, aliases) {
  const q = parsed.raw;
  const tokens = parsed.tokens;
  let results = (courses || []).filter(c => bmlNavMatchesTokens(c, tokens, aliases, q) || c.id === q);
  results = bmlNavSortResults(results, tokens, q, aliases);
  return results.slice(0, 80);
}

async function bmlNavFetchNeedle(origin, ver, courseTypeId, kind, needle, opts = {}) {
  const key = bmlNavNeedleKey(
    origin,
    kind,
    needle + (opts.startDateBegin ? '|since:' + String(opts.startDateBegin).slice(0, 10) : '')
  );
  const cached = bmlNavCacheGet(key);
  if (cached?.complete) return cached.courses.slice();

  const collected = [];
  const seen = new Set();
  const addAll = (list) => {
    for (const course of list || []) {
      if (!course?.id || seen.has(course.id)) continue;
      seen.add(course.id);
      collected.push(course);
    }
    bmlNavCacheSet(key, collected, false);
    if (opts.onUpdate) opts.onUpdate(collected);
  };

  if (kind === 'query') {
    const courses = await bmlNavSearchQueryRoute(origin, ver, needle, {
      maxPages: opts.maxPages,
      maxItems: opts.maxItems,
      startDateBegin: opts.startDateBegin,
      onPage: addAll
    });
    bmlNavCacheSet(key, courses, true);
    return courses;
  }

  const courses = await bmlNavSearchOrgField(origin, ver, courseTypeId, kind, needle, {
    maxPages: opts.maxPages,
    maxItems: opts.maxItems,
    onPage: (items) => addAll(items.map(item => bmlNavNormCourse(item)).filter(c => bmlNavLooksLikeCourse(c, courseTypeId)))
  });
  bmlNavCacheSet(key, courses, true);
  return courses;
}

async function bmlNavSearch(query, hintUrl, onPartial) {
  const origin = await bmlNavResolveOrigin(hintUrl);
  const ver = await bmlNavLpVersion(origin);
  const courseTypeId = await bmlNavCourseTypeId(origin, ver);
  const aliases = await bmlNavLoadAliases();
  const parsed = bmlNavParseQuery(query);
  const q = parsed.raw;
  const map = new Map();
  const add = (course) => {
    if (!course?.id || course.missing) return;
    const prev = map.get(course.id);
    map.set(course.id, prev ? { ...prev, ...course, alias: course.alias || prev.alias, startDate: course.startDate || prev.startDate } : course);
  };
  const emit = (more) => {
    if (typeof onPartial !== 'function') return;
    onPartial({
      origin,
      version: ver,
      query: q,
      more: !!more,
      results: bmlNavFilterSort([...map.values()], parsed, aliases)
    });
  };

  if (!q) {
    return {
      origin,
      version: ver,
      query: q,
      results: [],
      emptyHint: 'Pin courses to keep them here'
    };
  }

  if (parsed.ou) {
    const byOu = await bmlNavGetByOu(origin, ver, parsed.ou);
    // A numeric OLP code can collide with an unrelated org unit id. Keep searching by code.
    if (byOu && !byOu.missing && bmlNavLooksLikeCourse(byOu, courseTypeId)) add(byOu);
  }

  const cached = bmlNavCachedCoursesForQuery(origin, parsed);
  cached.courses.forEach(add);
  if (cached.courses.length) emit(!cached.complete);
  if (cached.complete) {
    const aliasHits = Object.entries(aliases).filter(([alias]) => {
      const hay = bmlNavNormText(alias);
      return parsed.tokens.length ? parsed.tokens.every(t => hay.includes(t)) : false;
    });
    for (const [alias, ou] of aliasHits) {
      const course = map.get(String(ou)) || await bmlNavGetByOu(origin, ver, ou);
      if (course) add({ ...course, alias });
    }
    return {
      origin,
      version: ver,
      query: q,
      results: bmlNavFilterSort([...map.values()], parsed, aliases)
    };
  }

  const aliasJobs = [];
  for (const [alias, ou] of Object.entries(aliases)) {
    const hay = bmlNavNormText(alias);
    if (parsed.tokens.length && parsed.tokens.every(t => hay.includes(t) || hay.replace(/\s+/g, '').includes(t))) {
      aliasJobs.push(bmlNavGetByOu(origin, ver, ou).then(course => {
        if (course) add({ ...course, alias });
      }).catch(() => {}));
    }
  }

  const jobs = [];
  const specific = !!(parsed.subject && parsed.number);
  // Name searches such as CFIEP can have many older cohorts before the current ones.
  const pageOpts = specific
    ? { maxPages: 20, maxItems: 400 }
    : { maxPages: 20, maxItems: 400 };
  const recentStart = bmlNavRecentStartIso();

  const onUpdate = (courses) => {
    courses.forEach(add);
    emit(true);
  };
  const recentOpts = { maxPages: 4, maxItems: 80, startDateBegin: recentStart, onUpdate };

  if (specific) {
    const codeNeedle = parsed.subject + '_' + parsed.number;
    const nameNeedle = parsed.subject + '*' + parsed.number;
    // Pull current/recent offerings first, then fill older semesters.
    if (bmlNavVerNum(ver) >= 1.61) {
      jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'query', codeNeedle, {
        maxPages: 2,
        maxItems: 40,
        startDateBegin: recentStart,
        onUpdate
      }).catch(() => []));
    }
    jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'code', codeNeedle, { ...pageOpts, onUpdate }).catch(() => []));
    jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'name', nameNeedle, { ...pageOpts, onUpdate }).catch(() => []));
    if (q && q !== nameNeedle) jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'name', q, { ...pageOpts, onUpdate }).catch(() => []));
  } else if (parsed.number) {
    if (bmlNavVerNum(ver) >= 1.61) jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'query', parsed.number, recentOpts).catch(() => []));
    jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'code', parsed.number, { ...pageOpts, onUpdate }).catch(() => []));
    jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'name', parsed.number, { ...pageOpts, onUpdate }).catch(() => []));
  } else if (parsed.subject) {
    // CourseLink lists older offerings first, so ask for recent matches before paging the full name search.
    if (bmlNavVerNum(ver) >= 1.61) jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'query', q || parsed.subject, recentOpts).catch(() => []));
    jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'code', parsed.subject, { ...pageOpts, onUpdate }).catch(() => []));
    jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'name', parsed.subject, { ...pageOpts, onUpdate }).catch(() => []));
    // Offering names such as CFIEP live in the name, while the OLP code is numeric.
    if (q && q.toUpperCase() !== parsed.subject) jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'name', q, { ...pageOpts, onUpdate }).catch(() => []));
  } else {
    const joined = parsed.tokens.join(' ');
    const compact = parsed.tokens.join('_');
    if (bmlNavVerNum(ver) >= 1.61 && (q || joined)) jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'query', q || joined, recentOpts).catch(() => []));
    if (q || joined) jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'name', q || joined, { ...pageOpts, onUpdate }).catch(() => []));
    if (compact) jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'code', compact, { ...pageOpts, onUpdate }).catch(() => []));
  }
  // Numeric OLP codes such as 2000410 are longer than a normal course number,
  // and a query like "2000410 W22" would otherwise search the combined code only.
  const digitToken = parsed.tokens.find(t => /^\d{5,}$/.test(t));
  if (digitToken && parsed.tokens.join('_') !== digitToken) {
    jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'code', digitToken, { ...pageOpts, onUpdate }).catch(() => []));
  }
  const olp = bmlNavParseOlpCode(q);
  if (olp) {
    const needles = [q, olp.number];
    if (olp.section) {
      needles.push(
        olp.number + '-' + olp.section,
        olp.number + '_' + olp.section,
        olp.number + '_OLP_DEOL' + olp.section
      );
    }
    for (const needle of [...new Set(needles)]) {
      jobs.push(bmlNavFetchNeedle(origin, ver, courseTypeId, 'code', needle, { ...pageOpts, onUpdate }).catch(() => []));
    }
  }

  if (jobs.length) await Promise.all(jobs);
  await Promise.all(aliasJobs);

  let results = bmlNavFilterSort([...map.values()], parsed, aliases);
  if (!results.length && specific && bmlNavVerNum(ver) >= 1.61) {
    try {
      const queried = await bmlNavFetchNeedle(origin, ver, courseTypeId, 'query', parsed.subject + '_' + parsed.number, {
        maxPages: 4,
        maxItems: 80,
        onUpdate
      });
      queried.forEach(add);
    } catch (_) {}
    results = bmlNavFilterSort([...map.values()], parsed, aliases);
  }

  if (!results.length) {
    const enrolled = await bmlNavLoadEnrollments(origin, ver, courseTypeId);
    for (const course of enrolled) {
      if (bmlNavMatchesTokens(course, parsed.tokens, aliases, q)) add(course);
    }
    results = bmlNavFilterSort([...map.values()], parsed, aliases);
  }

  emit(false);
  return { origin, version: ver, query: q, results };
}

function bmlNavPickCodeMatch(results, line, semester) {
  let hits = (results || []).filter(c => c && c.id && !c.missing);
  if (semester) hits = hits.filter(c => bmlNavCourseSemesterCode(c) === semester);
  if (!hits.length) return null;
  const olp = bmlNavParseOlpCode(line);
  if (olp) {
    const olpHits = hits.filter(course => bmlNavCourseMatchesOlp(course, olp));
    if (olpHits.length) hits = olpHits;
    else if (!olp.section) {
      // If every offering for this number is sectioned, keep those rather than failing the lookup.
      const related = hits.filter(course => (bmlNavOlpCodeParts(course) || {}).number === olp.number);
      if (!related.length) return null;
      hits = related;
    } else {
      return null;
    }
  }
  const parsed = bmlNavParseQuery(line);
  const aliases = BML_NAV_SEED_ALIASES;
  hits = bmlNavSortResults(hits, parsed.tokens, line, aliases);
  const section = (parsed.extras || []).filter(t => /^(?:DE|OL|DL|ON)?\d{1,2}$/.test(t) || /^[A-Z]{2}\d{2}$/.test(t));
  if (section.length) {
    const exact = hits.filter(course => {
      const hay = bmlNavNormText([course.code, course.name, course.semester].join(' '));
      const compact = hay.replace(/\s+/g, '');
      return section.every(t => bmlNavTokenInHay(hay, compact, t));
    });
    if (exact.length) hits = exact;
  }
  return hits[0];
}

async function bmlNavHydrateSemesters(courses, origin, ver, limit) {
  const list = (courses || []).slice(0, limit || 20);
  const out = [];
  for (const course of list) {
    if (bmlNavCourseSemesterCode(course)) {
      out.push(course);
      continue;
    }
    const full = await bmlNavGetByOu(origin, ver, course.id).catch(() => null);
    out.push(full ? { ...course, ...full } : course);
  }
  return out;
}

async function bmlNavMapPool(items, limit, worker) {
  const out = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await worker(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return out;
}

async function bmlNavResolveCodes(lines, semester, hintUrl, onProgress) {
  const origin = await bmlNavResolveOrigin(hintUrl);
  const ver = await bmlNavLpVersion(origin);
  const sem = String(semester || '').trim().toUpperCase();
  const rows = (lines || []).map(line => String(line || '').replace(/\s+$/, ''));
  const total = rows.filter(x => x.trim()).length;
  let done = 0;
  const mapped = await bmlNavMapPool(rows, 3, async (line) => {
    const raw = line.trim();
    if (!raw) return { input: '', ou: '', status: 'empty' };
    const existing = bmlNavExtractOu(raw);
    const pastedOu = existing && (/https?:|\/d2l\//i.test(raw) || /[?&]ou=/i.test(raw));
    if (pastedOu) {
      done++;
      if (onProgress) onProgress(done, total);
      return { input: raw, ou: existing, status: 'ok' };
    }
    try {
      const res = await bmlNavSearch(raw, hintUrl);
      let hit = bmlNavPickCodeMatch(res.results, raw, sem);
      if (!hit && sem) {
        const unknown = (res.results || []).filter(c => c && c.id && !c.missing && !bmlNavCourseSemesterCode(c));
        if (unknown.length) {
          const hydrated = await bmlNavHydrateSemesters(unknown, origin, ver, 24);
          hit = bmlNavPickCodeMatch(hydrated, raw, sem);
        }
      }
      // Bare digits can be an OLP course code or a pasted OU. Prefer the course code.
      if (!hit && /^\d{5,}$/.test(raw)) {
        const byOu = await bmlNavGetByOu(origin, ver, raw);
        const courseTypeId = await bmlNavCourseTypeId(origin, ver);
        if (byOu && !byOu.missing && bmlNavLooksLikeCourse(byOu, courseTypeId) &&
            (!sem || bmlNavCourseSemesterCode(byOu) === sem || !bmlNavCourseSemesterCode(byOu))) {
          hit = byOu;
        }
      }
      done++;
      if (onProgress) onProgress(done, total);
      if (!hit) return { input: raw, ou: '', status: 'missing' };
      return { input: raw, ou: String(hit.id), status: 'ok', course: hit };
    } catch (e) {
      done++;
      if (onProgress) onProgress(done, total);
      return { input: raw, ou: '', status: 'error', error: e.message || String(e) };
    }
  });
  return { origin, version: ver, semester: sem, results: mapped };
}

async function bmlNavResolveOus(lines, hintUrl) {
  const origin = await bmlNavResolveOrigin(hintUrl);
  const ver = await bmlNavLpVersion(origin);
  const ous = [];
  const seen = new Set();
  for (const line of lines) {
    const ou = bmlNavExtractOu(line);
    if (!ou || seen.has(ou)) continue;
    seen.add(ou);
    ous.push(ou);
  }
  const results = [];
  for (const ou of ous) {
    try {
      results.push(await bmlNavGetByOu(origin, ver, ou));
    } catch (e) {
      results.push({ id: ou, name: 'OU ' + ou, code: '', missing: true, error: e.message });
    }
  }
  return { origin, version: ver, results: results.filter(Boolean) };
}

function bmlNavExtractOu(input) {
  const s = String(input || '').trim();
  if (!s) return '';
  if (/^\d+$/.test(s)) return s;
  let m = s.match(/[?&]ou=(\d+)/i);
  if (m) return m[1];
  m = s.match(/\/d2l\/(?:home|le)\/(\d+)/i);
  if (m) return m[1];
  m = s.match(/(?:ou=|\/d2l\/(?:\w+|le)\/?)(\d+)/i);
  return m ? m[1] : '';
}

async function bmlNavSaveAlias(alias, ou) {
  const name = String(alias || '').trim();
  const id = String(ou || '').trim();
  if (!name || !/^\d+$/.test(id)) throw new Error('Nickname and OU are required');
  const stored = await bmlNavStorageGet([BML_NAV_ALIASES_KEY]);
  const next = { ...(stored[BML_NAV_ALIASES_KEY] || {}), [name]: id };
  await bmlNavStorageSet({ [BML_NAV_ALIASES_KEY]: next });
  return next;
}

async function bmlNavOpenUrls({ urls, replace, origin, newTab }) {
  const list = (urls || []).map(u => String(u || '').trim()).filter(Boolean);
  if (!list.length) throw new Error('Nothing to open');
  const resolvedOrigin = origin || await bmlNavResolveOrigin();
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  const windowId = active?.windowId;
  const tabs = await chrome.tabs.query(windowId != null ? { windowId } : { currentWindow: true });
  const created = [];
  const reuseCurrent = newTab === false && !!active?.id;
  for (let i = 0; i < list.length; i++) {
    if (i === 0 && reuseCurrent) {
      await chrome.tabs.update(active.id, { url: list[i], active: true });
      created.push(active.id);
      continue;
    }
    const tab = await chrome.tabs.create({
      url: list[i],
      active: i === 0,
      windowId
    });
    created.push(tab.id);
  }
  if (replace) {
    const keep = new Set(created);
    const toClose = tabs
      .filter(t => t.id && !keep.has(t.id) && bmlNavIsCourseLinkUrl(t.url, resolvedOrigin))
      .map(t => t.id);
    // Keep the window alive if every remaining tab would close.
    const remaining = tabs.filter(t => t.id && !toClose.includes(t.id)).length + created.length;
    if (toClose.length && remaining > 0) {
      await chrome.tabs.remove(toClose);
    }
  }
  return { ok: true, opened: created.length };
}

async function bmlNavCloseCourseLinkTabs(originHint) {
  const origin = originHint || await bmlNavResolveOrigin();
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const cl = tabs.filter(t => t.id && bmlNavIsCourseLinkUrl(t.url, origin));
  if (!cl.length) return { ok: true, closed: 0 };
  const others = tabs.filter(t => t.id && !cl.includes(t));
  let toClose = cl.map(t => t.id);
  if (!others.length) {
    // Leave one CourseLink tab so the window stays open.
    toClose = toClose.slice(1);
  }
  if (toClose.length) await chrome.tabs.remove(toClose);
  return { ok: true, closed: toClose.length, kept: cl.length - toClose.length };
}

async function bmlNavWhoami(hintUrl) {
  const origin = await bmlNavResolveOrigin(hintUrl);
  const ver = await bmlNavLpVersion(origin);
  const me = await bmlNavApiGet(origin, '/d2l/api/lp/' + ver + '/users/whoami');
  return {
    origin,
    version: ver,
    name: [me.FirstName, me.LastName].filter(Boolean).join(' ') || me.UniqueName || '',
    id: me.Identifier
  };
}
