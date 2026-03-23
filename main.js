import { createChatController } from './js/chats.js';
import { loadTheme, toggleTheme } from './js/theme.js';
import { createUI } from './js/ui.js';
import { animateInitialLoad } from './js/animations.js';

const theme = loadTheme();
const ui = createUI({ theme, onToggleTheme: handleThemeToggle });
const chatController = createChatController({ ui });

ui.bindController(chatController);
chatController.init();
animateInitialLoad(ui.getAnimationTargets());

function handleThemeToggle() {
  const nextTheme = toggleTheme();
  ui.applyTheme(nextTheme);
}
