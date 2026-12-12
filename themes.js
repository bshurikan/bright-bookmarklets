// themes.js - shared theme definitions for all extension surfaces
// Loaded by content.js (via manifest), popup.html, and options.html

const BML_THEME_KEY = 'bml_theme';
const BML_DEFAULT_THEME = 'aurora';

/** Classic (pre-Aurora) chrome: flat surfaces, smaller radii, no teal glow. */
function bmlClassicChrome({ accentRgb, onAccent = '#ffffff' }) {
  const soft = (a) => `rgba(${accentRgb}, ${a})`;
  return {
    '--accent-rgb':       accentRgb,
    '--accent-soft':      soft(0.14),
    '--accent-softer':    soft(0.08),
    '--accent-ring':      soft(0.18),
    '--accent-border':    soft(0.35),
    '--accent-glow':      'none',
    '--logo-glow':        'none',
    '--tab-glow':         'none',
    '--tab-glow-hover':   'none',
    '--panel-bg':         'var(--panel)',
    '--page-bg':          'var(--page)',
    '--modal-bg':         'var(--panel)',
    '--note-bg':          'var(--panel)',
    '--footer-bg':        'var(--panel)',
    '--footer-btn-bg':    'var(--raised)',
    '--soft-surface':     'var(--surface)',
    '--well':             'var(--panel)',
    // Labels that sit on the page background (not inside wells)
    '--on-sky-title':     'var(--text-muted)',
    '--on-sky-desc':      'var(--text-faint)',
    '--title-bg':         'none',
    '--title-color':      'var(--heading)',
    '--title-clip':       'border-box',
    // Used as -webkit-text-fill-color (must be a color; "none" breaks host pages that inherit fill)
    '--title-fill':       'var(--heading)',
    '--btn-primary-bg':   'linear-gradient(135deg, var(--gradient-from), var(--gradient-to))',
    '--btn-primary-glow': 'none',
    '--btn-primary-glow-hover': 'none',
    '--on-accent':        onAccent,
    '--radius':           '10px',
    '--radius-sm':        '7px',
    '--radius-ctl':       '7px',
    '--radius-pill':      '8px',
    '--radius-item':      '8px',
    '--radius-icon':      '7px',
    '--radius-card':      '10px',
    '--chrome-blur':      '0px',
    '--shadow':           '0 16px 40px rgba(0,0,0,.4)',
  };
}

const BML_THEMES = {
  // CourseProduction / Aurore-inspired: deep navy, teal accent, ice→violet gradient
  aurora: {
    name: 'Aurora',
    colorScheme: 'dark',
    vars: {
      '--panel':            '#131a2e',
      '--page':             '#0c1220',
      '--sunken':           '#0b111e',
      '--surface':          '#18223a',
      '--raised':           '#1e2a45',
      '--input':            '#1b2540',
      '--hover':            '#233252',
      '--active':           '#2a3c61',
      '--tab-bg':           '#18223a',
      '--border':           'rgba(140, 210, 235, 0.28)',
      '--border-subtle':    'rgba(140, 210, 235, 0.16)',
      '--border-strong':    'rgba(79, 209, 197, 0.45)',
      '--border-dim':       'rgba(140, 210, 235, 0.12)',
      '--heading':          '#f4f8ff',
      '--text':             '#edf3fc',
      '--text-2':           '#dbe5f4',
      '--text-secondary':   '#c2cfe4',
      '--text-label':       '#aebcd4',
      '--text-muted':       '#a6b4cc',
      '--text-dim':         '#95a4be',
      '--text-faint':       '#8393ae',
      '--text-ghost':       '#6f7f9b',
      '--accent':           '#4fd1c5',
      '--accent-alt':       '#8a5cff',
      '--accent-bright':    '#7ef0e4',
      '--accent-rgb':       '79, 209, 197',
      '--accent-soft':      'rgba(79, 209, 197, 0.12)',
      '--accent-softer':    'rgba(79, 209, 197, 0.08)',
      '--accent-ring':      'rgba(79, 209, 197, 0.16)',
      '--accent-border':    'rgba(79, 209, 197, 0.35)',
      '--accent-glow':      '0 0 14px rgba(79, 209, 197, 0.14)',
      '--logo-glow':        '0 0 0 1px rgba(79, 209, 197, 0.3), 0 0 16px rgba(79, 209, 197, 0.15)',
      '--tab-glow':         '-4px 0 18px rgba(0,0,0,.35), 0 0 0 1px rgba(79,209,197,.18)',
      '--tab-glow-hover':   '-4px 0 22px rgba(79,209,197,.22)',
      // Canvas sky paints the live aurora; these are quiet CSS fallbacks (reduced motion / no JS).
      // Full pages use the live canvas; sidebar uses stars-only over this quiet base.
      '--panel-bg':         '#0b1424',
      '--page-bg':          '#0b1424',
      '--modal-bg':         'linear-gradient(165deg, #1a2338 0%, #12182a 100%)',
      '--note-bg':          'linear-gradient(165deg, #1a2338 0%, #12182a 100%)',
      // Solid chrome (no glass blur) — glass over aurora / Brightspace was costly on Options + sidebar
      '--footer-bg':        '#0e1628',
      '--footer-btn-bg':    '#1a2338',
      '--soft-surface':     '#121a2e',
      '--well':             '#131a2e',
      '--chrome-blur':      '0px',
      // Aurore-style: teal eyebrow + bright mist over the night sky
      '--on-sky-title':     '#7ef0e4',
      '--on-sky-desc':      '#c8d4e8',
      '--title-bg':         'linear-gradient(120deg, #ffffff 18%, #7ef0e4 85%, #8a5cff 160%)',
      '--title-color':      'transparent',
      '--title-clip':       'text',
      '--title-fill':       'transparent',
      '--btn-primary-bg':   'linear-gradient(100deg, #4fd1c5, #33bbff 55%, #8a5cff)',
      '--btn-primary-glow': '0 0 18px rgba(79, 209, 197, 0.18)',
      '--btn-primary-glow-hover': '0 0 24px rgba(79, 209, 197, 0.28)',
      '--on-accent':        '#04141a',
      '--gradient-from':    '#4fd1c5',
      '--gradient-to':      '#8a5cff',
      '--success':          '#5eead4',
      '--success-glow':     'rgba(94, 234, 212, 0.45)',
      '--success-text':     '#7ef0e4',
      '--success-bg':       'rgba(79, 209, 197, 0.14)',
      '--error':            '#fb7185',
      '--error-text':       '#fda4af',
      '--error-bg':         'rgba(251, 113, 133, 0.14)',
      '--stat-num':         '#7ef0e4',
      '--type-path':        'rgba(79, 209, 197, 0.16)',
      '--type-query':       'rgba(51, 187, 255, 0.14)',
      '--type-script':      'rgba(138, 92, 255, 0.16)',
      '--type-replace':     'rgba(255, 184, 107, 0.14)',
      '--type-switchroot':  'rgba(94, 234, 212, 0.12)',
      '--danger-bg':        'rgba(251, 113, 133, 0.08)',
      '--danger-border':    'rgba(251, 113, 133, 0.28)',
      '--danger-text':      '#fda4af',
      '--danger-dim':       '#fb7185',
      '--danger-btn-border':'rgba(251, 113, 133, 0.45)',
      '--danger-btn-text':  '#fb7185',
      '--radius':           '16px',
      '--radius-sm':        '12px',
      '--radius-ctl':       '10px',
      '--radius-pill':      '999px',
      '--radius-item':      '14px',
      '--radius-icon':      '11px',
      '--radius-card':      '16px',
      '--shadow':           '0 20px 50px -24px rgba(0, 0, 0, 0.7)',
    }
  },

  midnight: {
    name: 'Midnight',
    colorScheme: 'dark',
    vars: {
      '--panel':           '#131326',
      '--page':            '#0c0c1a',
      '--sunken':          '#0f0f20',
      '--surface':         '#1a1a36',
      '--raised':          '#222246',
      '--input':           '#1f1f3d',
      '--hover':           '#292954',
      '--active':          '#343466',
      '--tab-bg':          '#1e1e3a',
      '--border':          '#424276',
      '--border-subtle':   '#323260',
      '--border-strong':   '#52528e',
      '--border-dim':      '#26264c',
      '--heading':         '#f5f5ff',
      '--text':            '#e8e8ff',
      '--text-2':          '#d6d6f5',
      '--text-secondary':  '#c0c0e4',
      '--text-label':      '#aeaed6',
      '--text-muted':      '#a2a2cc',
      '--text-dim':        '#8e8ebe',
      '--text-faint':      '#7c7cb0',
      '--text-ghost':      '#68689c',
      '--accent':          '#8888ff',
      '--accent-alt':      '#a855f7',
      '--accent-bright':   '#a8a8ff',
      '--gradient-from':   '#5858cc',
      '--gradient-to':     '#7c4dff',
      '--success':         '#4ade80',
      '--success-glow':    '#4ade8066',
      '--success-text':    '#80e090',
      '--success-bg':      '#2a5a2a',
      '--error':           '#ff6b6b',
      '--error-text':      '#ff8888',
      '--error-bg':        '#5a2a2a',
      '--stat-num':        '#7070c0',
      '--type-path':       '#1a2e1a',
      '--type-query':      '#1a1a2e',
      '--type-script':     '#2e1a2e',
      '--type-replace':    '#2e2e1a',
      '--type-switchroot': '#1a2e2e',
      '--danger-bg':       '#180a0a',
      '--danger-border':   '#3a1818',
      '--danger-text':     '#e09090',
      '--danger-dim':      '#6a3a3a',
      '--danger-btn-border':'#5a2020',
      '--danger-btn-text': '#c06060',
      ...bmlClassicChrome({ accentRgb: '136, 136, 255' }),
      '--shadow':          '0 16px 40px rgba(0,0,0,.45)',
    }
  },

  material: {
    name: 'Oceanic',
    colorScheme: 'dark',
    vars: {
      '--panel':           '#263238',
      '--page':            '#1e272c',
      '--sunken':          '#222b30',
      '--surface':         '#2e3c43',
      '--raised':          '#37474f',
      '--input':           '#2e3c43',
      '--hover':           '#405860',
      '--active':          '#4a6870',
      '--tab-bg':          '#2e3c43',
      '--border':          '#3e5660',
      '--border-subtle':   '#344850',
      '--border-strong':   '#506870',
      '--border-dim':      '#2e4048',
      '--heading':         '#eeffff',
      '--text':            '#cce0e8',
      '--text-2':          '#b8d0da',
      '--text-secondary':  '#9ab8c4',
      '--text-label':      '#9cb9c6',
      '--text-muted':      '#8caab7',
      '--text-dim':        '#7e9dab',
      '--text-faint':      '#7898a6',
      '--text-ghost':      '#6b8d9c',
      '--accent':          '#80cbc4',
      '--accent-alt':      '#89ddff',
      '--accent-bright':   '#a8e6e0',
      '--gradient-from':   '#4db6ac',
      '--gradient-to':     '#80cbc4',
      '--success':         '#c3e88d',
      '--success-glow':    '#c3e88d66',
      '--success-text':    '#c3e88d',
      '--success-bg':      '#2e4228',
      '--error':           '#f07178',
      '--error-text':      '#f48a90',
      '--error-bg':        '#3e2828',
      '--stat-num':        '#80cbc4',
      '--type-path':       '#2a4032',
      '--type-query':      '#283a44',
      '--type-script':     '#3a2842',
      '--type-replace':    '#3e3a28',
      '--type-switchroot': '#284040',
      '--danger-bg':       '#302020',
      '--danger-border':   '#4a2828',
      '--danger-text':     '#f48a90',
      '--danger-dim':      '#6a4040',
      '--danger-btn-border':'#7a4040',
      '--danger-btn-text': '#f48a90',
      ...bmlClassicChrome({ accentRgb: '128, 203, 196' }),
    }
  },

  light: {
    name: 'Light',
    colorScheme: 'light',
    vars: {
      '--panel':           '#ffffff',
      '--page':            '#f0f1f4',
      '--sunken':          '#f5f6f8',
      '--surface':         '#f0f1f5',
      '--raised':          '#e8e9ee',
      '--input':           '#f0f1f4',
      '--hover':           '#e0e1e8',
      '--active':          '#d4d5de',
      '--tab-bg':          '#e0e1e6',
      '--border':          '#c8c9d2',
      '--border-subtle':   '#d8d9e0',
      '--border-strong':   '#b0b1bc',
      '--border-dim':      '#dcdde4',
      '--heading':         '#1a1a30',
      '--text':            '#2a2a48',
      '--text-2':          '#3a3a58',
      '--text-secondary':  '#4a4a68',
      '--text-label':      '#5a5a78',
      '--text-muted':      '#6a6a88',
      '--text-dim':        '#7a7a98',
      '--text-faint':      '#8888a0',
      '--text-ghost':      '#a0a0b4',
      // Original Light accent (indigo), not Aurora teal
      '--accent':          '#4848b8',
      '--accent-alt':      '#7040e8',
      '--accent-bright':   '#5c5ccc',
      '--gradient-from':   '#4848b8',
      '--gradient-to':     '#7040e8',
      '--success':         '#15803d',
      '--success-glow':    '#16a34a44',
      '--success-text':    '#15803d',
      '--success-bg':      '#dcfce7',
      '--error':           '#b91c1c',
      '--error-text':      '#b91c1c',
      '--error-bg':        '#fee2e2',
      '--stat-num':        '#4848b8',
      '--type-path':       '#e0f0e0',
      '--type-query':      '#dceefa',
      '--type-script':     '#f0e0f4',
      '--type-replace':    '#faf4d8',
      '--type-switchroot': '#daf0f0',
      '--danger-bg':       '#fef2f2',
      '--danger-border':   '#fca5a5',
      '--danger-text':     '#b91c1c',
      '--danger-dim':      '#dc2626',
      '--danger-btn-border':'#f87171',
      '--danger-btn-text': '#b91c1c',
      ...bmlClassicChrome({ accentRgb: '72, 72, 184' }),
      '--shadow':          '0 16px 40px rgba(15, 23, 42, 0.12)',
    }
  }
};

const BML_UI_REV_KEY = 'bml_ui_rev';
const BML_UI_REV = 2; // Aurora default look (do not bump — would re-force Aurora)

const BML_PERF_KEY = 'bml_perf_level';
const BML_DEFAULT_PERF = 'balanced';
const BML_PERF_LEVELS = {
  minimal:  { idx: 0, label: 'Minimal',  fps: 0,  chromeBlur: '0px',  modalBlur: '0px', chromeFilter: 'none',      modalFilter: 'none' },
  balanced: { idx: 1, label: 'Balanced', fps: 15, chromeBlur: '4px',  modalBlur: '0px', chromeFilter: 'blur(4px)', modalFilter: 'none' },
  full:     { idx: 2, label: 'Full',     fps: 30, chromeBlur: '10px', modalBlur: '4px', chromeFilter: 'blur(10px)', modalFilter: 'blur(4px)' }
};
const BML_PERF_ORDER = ['minimal', 'balanced', 'full'];

const BML_ACCENT_KEY = 'bml_accent_overrides'; // { [themeId]: '#rrggbb' }

function bmlNormalizePerf(level) {
  return BML_PERF_LEVELS[level] ? level : BML_DEFAULT_PERF;
}

function bmlNormalizeHex(hex) {
  if (!hex) return null;
  let h = String(hex).trim();
  if (/^#[0-9a-fA-F]{3}$/.test(h)) {
    h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
  }
  if (!/^#[0-9a-fA-F]{6}$/.test(h)) return null;
  return h.toLowerCase();
}

function bmlHexToRgb(hex) {
  const h = bmlNormalizeHex(hex);
  if (!h) return null;
  return {
    r: parseInt(h.slice(1, 3), 16),
    g: parseInt(h.slice(3, 5), 16),
    b: parseInt(h.slice(5, 7), 16)
  };
}

function bmlDefaultAccent(themeId) {
  const t = BML_THEMES[themeId] || BML_THEMES[BML_DEFAULT_THEME];
  return bmlNormalizeHex(t.vars['--accent']) || '#4fd1c5';
}

function bmlOnAccentFor(hex) {
  const rgb = bmlHexToRgb(hex);
  if (!rgb) return '#ffffff';
  const lin = (c) => {
    c /= 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  const L = 0.2126 * lin(rgb.r) + 0.7152 * lin(rgb.g) + 0.0722 * lin(rgb.b);
  return L > 0.45 ? '#04141a' : '#ffffff';
}

function bmlBrightenHex(hex, amount = 0.18) {
  const rgb = bmlHexToRgb(hex);
  if (!rgb) return hex;
  const mix = (c) => Math.min(255, Math.round(c + (255 - c) * amount));
  const to = (n) => n.toString(16).padStart(2, '0');
  return '#' + to(mix(rgb.r)) + to(mix(rgb.g)) + to(mix(rgb.b));
}

/** Theme vars with optional custom accent applied (null/default = theme stock accent). */
function bmlResolveThemeVars(themeId, accentHex) {
  const id = BML_THEMES[themeId] ? themeId : BML_DEFAULT_THEME;
  const base = Object.assign({}, BML_THEMES[id].vars);
  const custom = bmlNormalizeHex(accentHex);
  const def = bmlDefaultAccent(id);
  if (!custom || custom === def) return base;

  const rgb = bmlHexToRgb(custom);
  const soft = (a) => `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a})`;
  const bright = bmlBrightenHex(custom);
  const to = base['--gradient-to'] || custom;

  base['--accent'] = custom;
  base['--accent-rgb'] = rgb.r + ', ' + rgb.g + ', ' + rgb.b;
  base['--accent-soft'] = soft(0.12);
  base['--accent-softer'] = soft(0.08);
  base['--accent-ring'] = soft(0.16);
  base['--accent-border'] = soft(0.35);
  base['--accent-bright'] = bright;
  base['--on-accent'] = bmlOnAccentFor(custom);
  base['--gradient-from'] = custom;
  base['--btn-primary-bg'] = `linear-gradient(100deg, ${custom}, ${bmlBrightenHex(custom, 0.12)} 55%, ${to})`;

  if (base['--accent-glow'] && base['--accent-glow'] !== 'none') {
    base['--accent-glow'] = `0 0 14px ${soft(0.14)}`;
    base['--logo-glow'] = `0 0 0 1px ${soft(0.3)}, 0 0 16px ${soft(0.15)}`;
    base['--tab-glow'] = `-4px 0 18px rgba(0,0,0,.35), 0 0 0 1px ${soft(0.18)}`;
    base['--tab-glow-hover'] = `-4px 0 22px ${soft(0.22)}`;
    base['--btn-primary-glow'] = `0 0 18px ${soft(0.18)}`;
    base['--btn-primary-glow-hover'] = `0 0 24px ${soft(0.28)}`;
  }
  if (id === 'aurora') {
    base['--on-sky-title'] = bright;
  }
  return base;
}

function bmlLoadAccentOverrides(cb) {
  try {
    chrome.storage.sync.get([BML_ACCENT_KEY], (r) => {
      const raw = r[BML_ACCENT_KEY];
      const out = {};
      if (raw && typeof raw === 'object') {
        for (const [k, v] of Object.entries(raw)) {
          const hex = bmlNormalizeHex(v);
          if (hex && BML_THEMES[k] && hex !== bmlDefaultAccent(k)) out[k] = hex;
        }
      }
      cb(out);
    });
  } catch (_) {
    cb({});
  }
}

function bmlSaveAccentOverrides(map, cb) {
  const clean = {};
  for (const [k, v] of Object.entries(map || {})) {
    const hex = bmlNormalizeHex(v);
    if (hex && BML_THEMES[k] && hex !== bmlDefaultAccent(k)) clean[k] = hex;
  }
  try {
    chrome.storage.sync.set({ [BML_ACCENT_KEY]: clean }, () => { if (cb) cb(clean); });
  } catch (_) {
    if (cb) cb(clean);
  }
}

function bmlApplyPerfLevel(level, el) {
  const id = bmlNormalizePerf(level);
  const cfg = BML_PERF_LEVELS[id];
  if (el && el.style) {
    el.style.setProperty('--chrome-blur', cfg.chromeBlur);
    el.style.setProperty('--bml-modal-blur', cfg.modalBlur);
    el.style.setProperty('--bml-chrome-filter', cfg.chromeFilter);
    el.style.setProperty('--bml-modal-filter', cfg.modalFilter);
  }
  if (typeof bmlSetAuroraPerf === 'function') {
    bmlSetAuroraPerf(id);
  }
}

function bmlLoadPerfLevel(cb) {
  try {
    chrome.storage.sync.get([BML_PERF_KEY], (r) => {
      cb(bmlNormalizePerf(r[BML_PERF_KEY]));
    });
  } catch (_) {
    cb(BML_DEFAULT_PERF);
  }
}

// Publish active theme + perf variables onto the host page <html> so bookmarklet modals match
function bmlPublishPageTheme(themeId, perfLevel, accentHex) {
  const id = BML_THEMES[themeId] ? themeId : BML_DEFAULT_THEME;
  const theme = BML_THEMES[id];
  const v = bmlResolveThemeVars(id, accentHex);
  const perf = BML_PERF_LEVELS[bmlNormalizePerf(perfLevel)];
  const docEl = document.documentElement;
  if (!docEl || !docEl.style) return;
  const map = {
    '--bml-t-panel':         v['--panel'],
    '--bml-t-page':          v['--page'],
    '--bml-t-surface':       v['--surface'],
    '--bml-t-raised':        v['--raised'],
    '--bml-t-input':         v['--input'],
    '--bml-t-border':        v['--border'],
    '--bml-t-border-subtle': v['--border-subtle'],
    '--bml-t-border-strong': v['--border-strong'],
    '--bml-t-heading':       v['--heading'],
    '--bml-t-text':          v['--text'],
    '--bml-t-muted':         v['--text-muted'],
    '--bml-t-accent':        v['--accent'],
    '--bml-t-accent-soft':   v['--accent-soft'],
    '--bml-t-accent-border': v['--accent-border'],
    '--bml-t-on-accent':     v['--on-accent'] || '#ffffff',
    '--bml-t-modal-blur':    perf.modalBlur,
    '--bml-t-scheme':        theme.colorScheme || 'dark'
  };
  for (const [k, val] of Object.entries(map)) {
    if (val != null) docEl.style.setProperty(k, val);
  }
  docEl.setAttribute('data-bml-theme', id);
}

// Apply theme CSS variables to a DOM element (optional accentHex override)
function bmlApplyTheme(themeId, el, accentHex) {
  const id = BML_THEMES[themeId] ? themeId : BML_DEFAULT_THEME;
  const theme = BML_THEMES[id];
  const vars = bmlResolveThemeVars(id, accentHex);
  for (const [k, v] of Object.entries(vars)) {
    el.style.setProperty(k, v);
  }
  if (el instanceof Element) {
    el.setAttribute('data-theme', id);
  }
  if (el === document.documentElement || el === document.body) {
    document.documentElement.style.colorScheme = theme.colorScheme || 'dark';
    document.documentElement.setAttribute('data-theme', id);
    // Live night sky on extension pages (options / welcome / popup)
    if (typeof bmlSyncAuroraSky === 'function') {
      bmlSyncAuroraSky(document.body, id === 'aurora');
    }
  }
}

// One-time migrate to Aurora on UI refresh; users can still switch themes after
function bmlLoadThemeId(cb) {
  try {
    chrome.storage.sync.get([BML_THEME_KEY, BML_UI_REV_KEY], (r) => {
      let themeId = r[BML_THEME_KEY] || BML_DEFAULT_THEME;
      if (r[BML_UI_REV_KEY] !== BML_UI_REV) {
        themeId = BML_DEFAULT_THEME;
        chrome.storage.sync.set({
          [BML_THEME_KEY]: themeId,
          [BML_UI_REV_KEY]: BML_UI_REV
        });
      }
      if (!BML_THEMES[themeId]) themeId = BML_DEFAULT_THEME;
      cb(themeId);
    });
  } catch (_) {
    cb(BML_DEFAULT_THEME);
  }
}
