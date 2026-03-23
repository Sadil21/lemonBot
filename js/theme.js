import { loadThemeFromStorage, saveThemeToStorage } from './storage.js';

const FALLBACK_THEME = 'light';

export function loadTheme() {
  const storedTheme = loadThemeFromStorage();
  const systemPrefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = storedTheme || (systemPrefersDark ? 'dark' : FALLBACK_THEME);
  applyTheme(theme);
  return theme;
}

export function toggleTheme() {
  const isDark = document.documentElement.classList.contains('dark');
  const nextTheme = isDark ? 'light' : 'dark';
  applyTheme(nextTheme);
  saveThemeToStorage(nextTheme);
  return nextTheme;
}

export function applyTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  saveThemeToStorage(theme);
}
