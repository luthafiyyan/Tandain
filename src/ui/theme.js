/**
 * theme.js
 * Manajemen tema Apple Human Interface Guidelines:
 * Otomatis mengikuti prefers-color-scheme tanpa mengunci localStorage
 * sampai pengguna memilih toggle manual.
 */

const THEME_KEY = 'tandain_theme';

function updateThemeIcon(theme) {
  const sunIcon = document.getElementById('themeIconSun');
  const moonIcon = document.getElementById('themeIconMoon');
  const btn = document.getElementById('btnToggleTheme');
  const isDark = theme === 'dark';
  if (sunIcon) sunIcon.style.display = isDark ? 'block' : 'none';
  if (moonIcon) moonIcon.style.display = isDark ? 'none' : 'block';
  if (btn) btn.setAttribute('title', isDark ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap');
}

function applyThemeToDom(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', theme === 'dark' ? '#1C1C1E' : '#F5F5F7');
  }
  updateThemeIcon(theme);
}

export function initTheme() {
  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem(THEME_KEY);
  } catch (_) {}

  let theme = savedTheme;
  if (theme !== 'dark' && theme !== 'light') {
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    theme = prefersDark ? 'dark' : 'light';
  }

  applyThemeToDom(theme);

  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
      let manualTheme = null;
      try {
        manualTheme = localStorage.getItem(THEME_KEY);
      } catch (_) {}
      if (!manualTheme) {
        applyThemeToDom(e.matches ? 'dark' : 'light');
      }
    });
  }

  return theme;
}

export function applyTheme(theme) {
  applyThemeToDom(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch (_) {}
}

export function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  const next = current === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}
