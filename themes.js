// themes.js - shared theme definitions for all extension surfaces
// Loaded by content.js (via manifest), popup.html, and options.html

const BML_THEME_KEY = 'bml_theme';
const BML_DEFAULT_THEME = 'aurora';

const BML_THEMES = {
  // CourseProduction / Aurore-inspired: deep navy, teal accent, ice→violet gradient
  aurora: {
    name: 'Aurora',
    colorScheme: 'dark',
    vars: {
      '--panel':            '#12182a',
      '--page':             '#0b101c',
      '--sunken':           '#0a101c',
      '--surface':          '#151c30',
      '--raised':           '#1a2338',
      '--input':            '#151c30',
      '--hover':            '#1e2a42',
      '--active':           '#243352',
      '--tab-bg':           '#151c30',
      '--border':           'rgba(120, 200, 220, 0.18)',
      '--border-subtle':    'rgba(120, 200, 220, 0.10)',
      '--border-strong':    'rgba(79, 209, 197, 0.35)',
      '--border-dim':       'rgba(120, 200, 220, 0.08)',
      '--heading':          '#e8eef8',
      '--text':             '#e8eef8',
      '--text-2':           '#d5deec',
      '--text-secondary':   '#a9b6cc',
      '--text-label':       '#8b97b0',
      '--text-muted':       '#8b97b0',
      '--text-dim':         '#7a879e',
      '--text-faint':       '#6b7891',
      '--text-ghost':       '#5a6780',
      '--accent':           '#4fd1c5',
      '--accent-alt':       '#8a5cff',
      '--accent-bright':    '#7ef0e4',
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
      '--shadow':           '0 20px 50px -24px rgba(0, 0, 0, 0.7)',
    }
  },

  midnight: {
    name: 'Midnight',
    colorScheme: 'dark',
    vars: {
      '--panel':           '#0d0d1a',
      '--page':            '#08080f',
      '--sunken':          '#0a0a18',
      '--surface':         '#12122a',
      '--raised':          '#18183a',
      '--input':           '#1a1a30',
      '--hover':           '#222248',
      '--active':          '#2e2e58',
      '--tab-bg':          '#1a1a2e',
      '--border':          '#32325a',
      '--border-subtle':   '#262648',
      '--border-strong':   '#3a3a68',
      '--border-dim':      '#1e1e38',
      '--heading':         '#eeeeff',
      '--text':            '#d8d8f8',
      '--text-2':          '#c8c8e8',
      '--text-secondary':  '#aaaacc',
      '--text-label':      '#9090b8',
      '--text-muted':      '#7878a8',
      '--text-dim':        '#6868a0',
      '--text-faint':      '#5858a0',
      '--text-ghost':      '#4a4a80',
      '--accent':          '#8888ff',
      '--accent-alt':      '#a855f7',
      '--accent-bright':   '#a8a8ff',
      '--on-accent':       '#0a0a18',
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
      '--radius':          '12px',
      '--radius-sm':       '8px',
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
      '--on-accent':       '#1e272c',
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
      '--radius':          '12px',
      '--radius-sm':       '8px',
      '--shadow':          '0 16px 40px rgba(0,0,0,.4)',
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
      '--accent':          '#0d9488',
      '--accent-alt':      '#7c3aed',
      '--accent-bright':   '#14b8a6',
      '--on-accent':       '#ffffff',
      '--gradient-from':   '#0d9488',
      '--gradient-to':     '#7c3aed',
      '--success':         '#15803d',
      '--success-glow':    '#16a34a44',
      '--success-text':    '#15803d',
      '--success-bg':      '#dcfce7',
      '--error':           '#b91c1c',
      '--error-text':      '#b91c1c',
      '--error-bg':        '#fee2e2',
      '--stat-num':        '#0d9488',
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
      '--radius':          '14px',
      '--radius-sm':       '10px',
      '--shadow':          '0 16px 40px rgba(15, 23, 42, 0.12)',
    }
  }
};

const BML_UI_REV_KEY = 'bml_ui_rev';
const BML_UI_REV = 2; // Aurora default look

// Apply theme CSS variables to a DOM element
function bmlApplyTheme(themeId, el) {
  const theme = BML_THEMES[themeId] || BML_THEMES[BML_DEFAULT_THEME];
  for (const [k, v] of Object.entries(theme.vars)) {
    el.style.setProperty(k, v);
  }
  if (el === document.documentElement || el === document.body) {
    document.documentElement.style.colorScheme = theme.colorScheme || 'dark';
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
