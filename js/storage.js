const STORAGE_KEYS = {
  chats: 'lemonbot_chats',
  currentChatId: 'lemonbot_current_chat_id',
  theme: 'lemonbot_theme',
  selectedModel: 'lemonbot_selected_model'
};

export { STORAGE_KEYS };

export function loadChats() {
  return parseJson(STORAGE_KEYS.chats, []);
}

export function saveChats(chats) {
  localStorage.setItem(STORAGE_KEYS.chats, JSON.stringify(chats));
}

export function loadCurrentChatId() {
  return localStorage.getItem(STORAGE_KEYS.currentChatId);
}

export function saveCurrentChatId(chatId) {
  if (!chatId) {
    localStorage.removeItem(STORAGE_KEYS.currentChatId);
    return;
  }
  localStorage.setItem(STORAGE_KEYS.currentChatId, chatId);
}

export function loadThemeFromStorage() {
  return localStorage.getItem(STORAGE_KEYS.theme);
}

export function saveThemeToStorage(theme) {
  localStorage.setItem(STORAGE_KEYS.theme, theme);
}

export function loadSelectedModel() {
  return localStorage.getItem(STORAGE_KEYS.selectedModel);
}

export function saveSelectedModel(model) {
  localStorage.setItem(STORAGE_KEYS.selectedModel, model);
}

function parseJson(key, fallback) {
  try {
    const rawValue = localStorage.getItem(key);
    return rawValue ? JSON.parse(rawValue) : fallback;
  } catch {
    return fallback;
  }
}
