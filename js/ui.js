import { animateDrawer, animateMessageIn, animateThemeFlash, animateToast, animateWelcomeState } from './animations.js';

const SIDEBAR_STORAGE_KEY = 'lemonbot_sidebar_collapsed';

export function createUI({ theme, onToggleTheme }) {
  const elements = getElements();
  let controller = null;
  let replyContext = null;
  let drawerOpen = false;
  let sidebarCollapsed = loadSidebarPreference();

  applyTheme(theme);
  applySidebarState(sidebarCollapsed);
  attachStaticEvents();
  autoResizeComposer();
  refreshIcons();

  return {
    bindController(nextController) {
      controller = nextController;
    },
    applyTheme,
    getAnimationTargets() {
      return {
        sidebar: elements.sidebar,
        header: elements.header,
        welcomeCard: elements.welcomeState,
        composer: elements.composerForm
      };
    },
    renderChatList(chats, currentChatId, query) {
      const filteredChats = filterChats(chats, query);
      elements.chatCount.textContent = `${filteredChats.length}`;
      elements.chatList.innerHTML = '';

      if (!filteredChats.length) {
        const empty = document.createElement('div');
        empty.className = 'rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-3 text-xs text-[var(--muted)]';
        empty.textContent = query ? 'No chats match your search yet.' : 'No conversations yet. Start a fresh one.';
        elements.chatList.appendChild(empty);
        refreshIcons();
        return;
      }

      filteredChats.forEach((chat) => {
        const item = document.createElement('article');
        item.className = `chat-item rounded-[1.6rem] p-2.5 ${chat.id === currentChatId ? 'is-active' : ''}`;
        item.innerHTML = `
          <div class="flex items-start gap-2.5">
            <button class="chat-open min-w-0 flex-1 text-left" data-chat-id="${chat.id}">
              <div class="flex items-center justify-between gap-2">
                <h3 class="truncate text-[13px] font-semibold leading-5">${escapeHtml(chat.title)}</h3>
                <span class="shrink-0 text-[11px] text-[var(--muted)]">${formatRelativeTime(chat.updatedAt)}</span>
              </div>
              <p class="mt-1 line-clamp-2 text-[12px] leading-5 text-[var(--muted)]">${escapeHtml(getPreview(chat))}</p>
            </button>
            <div class="flex flex-col gap-1.5">
              <button class="tooltip-button chat-rename inline-flex min-h-7 min-w-7 items-center justify-center rounded-full border border-transparent px-2 text-[11px] text-[var(--muted)] transition hover:border-[var(--border)] hover:bg-[var(--surface)] hover:text-[var(--text)]" data-chat-id="${chat.id}" aria-label="Rename chat" data-tooltip="Rename chat">
                <i data-lucide="pencil-line" class="h-3.5 w-3.5"></i>
              </button>
              <button class="tooltip-button chat-delete inline-flex min-h-7 min-w-7 items-center justify-center rounded-full border border-transparent px-2 text-[11px] text-[var(--muted)] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-400/10 dark:hover:bg-rose-400/10 dark:hover:text-rose-200" data-chat-id="${chat.id}" aria-label="Delete chat" data-tooltip="Delete chat">
                <i data-lucide="trash-2" class="h-3.5 w-3.5"></i>
              </button>
            </div>
          </div>
        `;
        elements.chatList.appendChild(item);
      });

      refreshIcons();
    },
    renderConversation({ chat, isTyping }) {
      elements.messagesContainer.innerHTML = '';

      if (!chat || !chat.messages.length) {
        this.showWelcomeState();
        updateHeader(chat);
        elements.modelSelect.value = chat?.selectedModel || elements.modelSelect.value;
        refreshIcons();
        return;
      }

      elements.welcomeState.classList.add('hidden');
      elements.messagesContainer.classList.remove('hidden');
      updateHeader(chat);
      elements.modelSelect.value = chat.selectedModel;

      chat.messages.forEach((message) => {
        const node = buildMessageNode(message, chat.messages);
        elements.messagesContainer.appendChild(node);
        animateMessageIn(node);
      });

      if (isTyping) {
        elements.messagesContainer.appendChild(buildTypingNode());
      }

      refreshIcons();
      scrollConversationToBottom();
    },
    showWelcomeState() {
      elements.messagesContainer.classList.add('hidden');
      elements.welcomeState.classList.remove('hidden');
      animateWelcomeState(elements.welcomeState);
      updateHeader(null);
      refreshIcons();
    },
    readComposerValue() {
      return elements.messageInput.value;
    },
    clearComposer() {
      elements.messageInput.value = '';
      autoResizeComposer();
    },
    focusComposer() {
      elements.messageInput.focus();
    },
    setReplyContext(message) {
      replyContext = message;
      if (!message) {
        elements.replyPreview.classList.add('hidden');
        elements.replyPreviewText.textContent = '';
        refreshIcons();
        return;
      }

      elements.replyPreviewText.textContent = message.content;
      elements.replyPreview.classList.remove('hidden');
      refreshIcons();
    },
    getReplyContext() {
      return replyContext;
    },
    clearReplyContext() {
      replyContext = null;
      elements.replyPreview.classList.add('hidden');
      elements.replyPreviewText.textContent = '';
      refreshIcons();
    },
    setRequestState(isRequesting) {
      elements.messageInput.disabled = isRequesting;
      elements.modelSelect.disabled = isRequesting;
      elements.sendBtn.disabled = isRequesting;
      elements.stopBtn.disabled = !isRequesting;
      elements.stopBtn.classList.toggle('hidden', !isRequesting);
      elements.composerHint.textContent = isRequesting
        ? 'LemonBot is generating a live response...'
        : 'Enter to send, Shift+Enter for a new line';
      refreshIcons();
    },
    showToast(message) {
      const toast = document.createElement('div');
      toast.className = 'toast rounded-2xl px-4 py-3 text-sm shadow-soft';
      toast.textContent = message;
      elements.toastRoot.appendChild(toast);
      animateToast(toast);
      window.setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-8px)';
        window.setTimeout(() => toast.remove(), 180);
      }, 2200);
    },
    closeDrawer() {
      if (!drawerOpen || !isMobileViewport()) {
        return;
      }
      drawerOpen = false;
      animateDrawer(elements.sidebar, elements.drawerOverlay, false);
    }
  };

  function attachStaticEvents() {
    elements.themeToggleBtn.addEventListener('click', () => {
      onToggleTheme();
      animateThemeFlash();
      refreshIcons();
    });

    elements.openSidebarBtn.addEventListener('click', () => setDrawer(true));
    elements.closeSidebarBtn.addEventListener('click', () => setDrawer(false));
    elements.drawerOverlay.addEventListener('click', () => setDrawer(false));
    elements.desktopSidebarToggle.addEventListener('click', toggleSidebarCollapse);
    elements.headerSidebarToggle.addEventListener('click', toggleSidebarCollapse);

    elements.newChatBtn.addEventListener('click', () => {
      controller?.createNewChat();
      if (isMobileViewport()) {
        setDrawer(false);
      }
    });

    elements.renameChatBtn.addEventListener('click', () => controller?.renameCurrentChat());
    elements.chatSearchInput.addEventListener('input', (event) => controller?.setSearchQuery(event.target.value));
    elements.modelSelect.addEventListener('change', (event) => controller?.setSelectedModel(event.target.value));
    elements.clearReplyBtn.addEventListener('click', () => controller?.clearReply());
    elements.stopBtn.addEventListener('click', () => controller?.stopGenerating());

    elements.composerForm.addEventListener('submit', (event) => {
      event.preventDefault();
      controller?.submitMessage();
    });

    elements.messageInput.addEventListener('input', autoResizeComposer);
    elements.messageInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        controller?.submitMessage();
      }
    });

    elements.chatList.addEventListener('click', (event) => {
      const target = event.target.closest('button');
      if (!target) {
        return;
      }

      const chatId = target.dataset.chatId;
      if (target.classList.contains('chat-open')) {
        controller?.openChat(chatId);
        if (isMobileViewport()) {
          setDrawer(false);
        }
      } else if (target.classList.contains('chat-delete')) {
        controller?.deleteChat(chatId);
      } else if (target.classList.contains('chat-rename')) {
        controller?.renameChat(chatId);
      }
    });

    elements.messagesContainer.addEventListener('click', async (event) => {
      const actionButton = event.target.closest('button[data-action]');
      if (!actionButton) {
        return;
      }

      const { action, messageId } = actionButton.dataset;
      if (action === 'copy') {
        await controller?.copyMessage(messageId);
      }
      if (action === 'reply') {
        controller?.replyToMessage(messageId);
      }
    });

    elements.suggestedPrompts.querySelectorAll('[data-prompt]').forEach((chip) => {
      chip.addEventListener('click', () => {
        elements.messageInput.value = chip.dataset.prompt || '';
        autoResizeComposer();
        elements.messageInput.focus();
      });
    });

    window.addEventListener('resize', () => {
      if (!isMobileViewport()) {
        drawerOpen = false;
        elements.drawerOverlay.classList.add('hidden');
        elements.sidebar.style.transform = '';
      }
    });
  }

  function setDrawer(nextState) {
    if (!isMobileViewport()) {
      drawerOpen = false;
      elements.drawerOverlay.classList.add('hidden');
      elements.sidebar.style.transform = '';
      return;
    }

    drawerOpen = nextState;
    animateDrawer(elements.sidebar, elements.drawerOverlay, nextState);
  }

  function toggleSidebarCollapse() {
    sidebarCollapsed = !sidebarCollapsed;
    applySidebarState(sidebarCollapsed);
    localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? '1' : '0');
    refreshIcons();
  }

  function applySidebarState(isCollapsed) {
    document.body.classList.toggle('sidebar-collapsed', isCollapsed);
    elements.desktopSidebarToggle.setAttribute('aria-label', isCollapsed ? 'Expand sidebar' : 'Collapse sidebar');
    elements.headerSidebarToggle.setAttribute('aria-label', isCollapsed ? 'Expand sidebar' : 'Collapse sidebar');
    elements.desktopSidebarToggle.dataset.tooltip = isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';
    elements.headerSidebarToggle.dataset.tooltip = isCollapsed ? 'Expand sidebar' : 'Collapse sidebar';

    const iconName = isCollapsed ? 'panel-left-open' : 'panel-left-close';
    setButtonIcon(elements.desktopSidebarToggle, iconName);
    setButtonIcon(elements.headerSidebarToggle, iconName);
  }

  function applyTheme(nextTheme) {
    const isDark = nextTheme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    elements.themeToggleBtn.setAttribute('aria-label', isDark ? 'Light mode' : 'Dark mode');
    elements.themeToggleBtn.dataset.tooltip = isDark ? 'Light mode' : 'Dark mode';
    setButtonIcon(elements.themeToggleBtn, isDark ? 'sun-medium' : 'moon-star');
    refreshIcons();
  }

  function updateHeader(chat) {
    elements.chatTitle.textContent = chat?.title || 'Fresh conversation';
    elements.headerEyebrow.textContent = chat ? 'Current chat' : 'LemonBot';
    elements.renameChatBtn.classList.toggle('hidden', !chat);
    refreshIcons();
  }

  function autoResizeComposer() {
    elements.messageInput.style.height = '0px';
    elements.messageInput.style.height = `${Math.min(elements.messageInput.scrollHeight, 192)}px`;
  }
}

function getElements() {
  return {
    sidebar: document.getElementById('sidebar'),
    drawerOverlay: document.getElementById('drawerOverlay'),
    closeSidebarBtn: document.getElementById('closeSidebarBtn'),
    openSidebarBtn: document.getElementById('openSidebarBtn'),
    desktopSidebarToggle: document.getElementById('desktopSidebarToggle'),
    headerSidebarToggle: document.getElementById('headerSidebarToggle'),
    newChatBtn: document.getElementById('newChatBtn'),
    chatSearchInput: document.getElementById('chatSearchInput'),
    chatCount: document.getElementById('chatCount'),
    chatList: document.getElementById('chatList'),
    header: document.querySelector('header'),
    headerEyebrow: document.getElementById('headerEyebrow'),
    chatTitle: document.getElementById('chatTitle'),
    renameChatBtn: document.getElementById('renameChatBtn'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    welcomeState: document.getElementById('welcomeState'),
    messagesContainer: document.getElementById('messagesContainer'),
    suggestedPrompts: document.getElementById('suggestedPrompts'),
    replyPreview: document.getElementById('replyPreview'),
    replyPreviewText: document.getElementById('replyPreviewText'),
    clearReplyBtn: document.getElementById('clearReplyBtn'),
    composerForm: document.getElementById('composerForm'),
    composerHint: document.getElementById('composerHint'),
    stopBtn: document.getElementById('stopBtn'),
    modelSelect: document.getElementById('modelSelect'),
    messageInput: document.getElementById('messageInput'),
    sendBtn: document.getElementById('sendBtn'),
    toastRoot: document.getElementById('toastRoot')
  };
}

function buildMessageNode(message, messages) {
  const row = document.createElement('div');
  row.className = `message-row flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`;

  const replySource = message.replyTo ? messages.find((item) => item.id === message.replyTo) : null;
  const bubble = document.createElement('article');
  const errorClasses = message.isError
    ? 'border-rose-200 bg-rose-50 text-rose-900 dark:border-rose-400/10 dark:bg-rose-400/10 dark:text-rose-100'
    : '';
  bubble.className = `message-bubble max-w-[85%] sm:max-w-[78%] ${message.role === 'user' ? 'message-bubble--user' : 'message-bubble--assistant'} ${errorClasses}`;

  bubble.innerHTML = `
    <div class="flex items-start justify-between gap-4">
      <div class="min-w-0">
        <p class="text-xs font-semibold uppercase tracking-[0.16em] ${message.role === 'user' ? 'text-slate-800/70' : 'text-[var(--muted)]'}">${message.role === 'user' ? 'You' : (message.isError ? 'LemonBot error' : 'LemonBot')}</p>
        ${replySource ? `<div class="mt-3 rounded-2xl border px-3 py-2 text-xs ${message.role === 'user' ? 'border-slate-800/10 bg-white/35 text-slate-800/75' : 'border-[var(--border)] bg-[var(--accent-soft)] text-[var(--muted)]'}">Replying to: ${escapeHtml(replySource.content.slice(0, 120))}</div>` : ''}
        <div class="message-content mt-3">${renderRichContent(message.content)}</div>
        <div class="mt-4 flex items-center justify-between gap-4">
          <span class="text-xs ${message.role === 'user' ? 'text-slate-800/70' : 'text-[var(--muted)]'}">${formatTime(message.timestamp)}</span>
          ${message.role === 'assistant' ? `
            <div class="flex items-center gap-2">
              <button data-action="reply" data-message-id="${message.id}" class="tooltip-button rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium transition hover:border-lemon-300" data-tooltip="Reply" aria-label="Reply">
                <i data-lucide="reply" class="h-3.5 w-3.5"></i>
              </button>
              <button data-action="copy" data-message-id="${message.id}" class="tooltip-button rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-medium transition hover:border-lemon-300" data-tooltip="Copy" aria-label="Copy">
                <i data-lucide="copy" class="h-3.5 w-3.5"></i>
              </button>
            </div>
          ` : '<span></span>'}
        </div>
      </div>
    </div>
  `;

  row.appendChild(bubble);
  return row;
}

function buildTypingNode() {
  const wrapper = document.createElement('div');
  wrapper.className = 'flex justify-start';
  wrapper.innerHTML = `
    <div class="message-bubble message-bubble--assistant flex items-center gap-2 rounded-[1.75rem] px-4 py-4 text-[var(--muted)]">
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
      <span class="typing-dot"></span>
    </div>
  `;
  return wrapper;
}

function renderRichContent(content) {
  const parts = content.split(/```/g);
  return parts.map((part, index) => {
    if (index % 2 === 1) {
      return `<pre><code>${escapeHtml(part.trim())}</code></pre>`;
    }
    return part
      .split(/\n{2,}/g)
      .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br>')}</p>`)
      .join('');
  }).join('');
}

function scrollConversationToBottom() {
  window.requestAnimationFrame(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
}

function getPreview(chat) {
  const lastMessage = chat.messages.at(-1);
  return lastMessage ? lastMessage.content.replace(/\n/g, ' ').slice(0, 90) : 'New conversation';
}

function filterChats(chats, query) {
  if (!query.trim()) {
    return chats;
  }
  const normalized = query.trim().toLowerCase();
  return chats.filter((chat) => {
    const haystack = `${chat.title} ${getPreview(chat)}`.toLowerCase();
    return haystack.includes(normalized);
  });
}

function formatRelativeTime(timestamp) {
  const date = new Date(timestamp);
  const now = Date.now();
  const diffMinutes = Math.floor((now - date.getTime()) / 60000);

  if (diffMinutes < 1) {
    return 'now';
  }
  if (diffMinutes < 60) {
    return `${diffMinutes}m`;
  }
  if (diffMinutes < 1440) {
    return `${Math.floor(diffMinutes / 60)}h`;
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatTime(timestamp) {
  return new Date(timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function loadSidebarPreference() {
  return localStorage.getItem(SIDEBAR_STORAGE_KEY) === '1';
}

function setButtonIcon(button, iconName) {
  if (!button) {
    return;
  }

  button.innerHTML = `<i data-lucide="${iconName}" class="h-4 w-4"></i>`;
}
function refreshIcons() {
  if (!window.lucide?.createIcons) {
    return;
  }
  try {
    window.lucide.createIcons();
  } catch (error) {
    console.warn('LemonBot icon refresh skipped.', error);
  }
}

function isMobileViewport() {
  return window.innerWidth < 1024;
}


