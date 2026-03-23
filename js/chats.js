import { requestChatCompletion } from './api.js';
import {
  loadChats,
  loadCurrentChatId,
  loadSelectedModel,
  saveChats,
  saveCurrentChatId,
  saveSelectedModel
} from './storage.js';

const DEFAULT_MODEL = 'stepfun/step-3.5-flash:free';

export function createChatController({ ui }) {
  const state = {
    chats: [],
    currentChatId: null,
    searchQuery: '',
    isTyping: false,
    requestController: null
  };

  return {
    init,
    createNewChat,
    openChat,
    deleteChat,
    renameChat,
    renameCurrentChat,
    setSearchQuery,
    setSelectedModel,
    submitMessage,
    stopGenerating,
    replyToMessage,
    clearReply,
    copyMessage
  };

  function init() {
    state.chats = loadChats().sort(sortChats);
    state.currentChatId = loadCurrentChatId();

    if (state.currentChatId && !getCurrentChat()) {
      state.currentChatId = state.chats[0]?.id || null;
      saveCurrentChatId(state.currentChatId);
    }

    render();
  }

  function render() {
    const currentChat = getCurrentChat();
    ui.renderChatList(state.chats, state.currentChatId, state.searchQuery);
    ui.renderConversation({ chat: currentChat, isTyping: state.isTyping });
    ui.setRequestState(state.isTyping);
  }

  function createNewChat(prefill) {
    const now = new Date().toISOString();
    const chat = {
      id: crypto.randomUUID(),
      title: 'New chat',
      createdAt: now,
      updatedAt: now,
      selectedModel: loadSelectedModel() || DEFAULT_MODEL,
      messages: []
    };

    if (prefill) {
      chat.title = buildChatTitle(prefill);
    }

    state.chats.unshift(chat);
    state.currentChatId = chat.id;
    persist();
    ui.clearReplyContext();
    render();
    ui.focusComposer();
    return chat;
  }

  function openChat(chatId) {
    if (!chatId) {
      return;
    }
    state.currentChatId = chatId;
    saveCurrentChatId(chatId);
    ui.clearReplyContext();
    render();
  }

  function deleteChat(chatId) {
    const chat = state.chats.find((item) => item.id === chatId);
    if (!chat) {
      return;
    }

    if (state.currentChatId === chatId && state.isTyping) {
      stopGenerating({ silent: true });
    }

    state.chats = state.chats.filter((item) => item.id !== chatId);
    if (state.currentChatId === chatId) {
      state.currentChatId = state.chats[0]?.id || null;
      saveCurrentChatId(state.currentChatId);
      ui.clearReplyContext();
    }
    persist();
    render();
    ui.showToast(`Deleted "${chat.title}"`);
  }

  function renameChat(chatId) {
    const chat = state.chats.find((item) => item.id === chatId);
    if (!chat) {
      return;
    }
    const nextTitle = window.prompt('Rename chat', chat.title);
    if (!nextTitle || !nextTitle.trim()) {
      return;
    }
    chat.title = nextTitle.trim().slice(0, 80);
    touchChat(chat);
    persist();
    render();
    ui.showToast('Chat renamed');
  }

  function renameCurrentChat() {
    if (!state.currentChatId) {
      return;
    }
    renameChat(state.currentChatId);
  }

  function setSearchQuery(query) {
    state.searchQuery = query;
    ui.renderChatList(state.chats, state.currentChatId, state.searchQuery);
  }

  function setSelectedModel(model) {
    const currentChat = getCurrentChat() || createNewChat();
    currentChat.selectedModel = model;
    saveSelectedModel(model);
    touchChat(currentChat, false);
    persist();
    render();
  }

  async function submitMessage() {
    const content = ui.readComposerValue().trim();
    if (!content || state.isTyping) {
      return;
    }

    let currentChat = getCurrentChat();
    if (!currentChat) {
      currentChat = createNewChat(content);
    }

    const replyContext = ui.getReplyContext();
    const userMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content,
      timestamp: new Date().toISOString(),
      replyTo: replyContext?.id || null
    };

    currentChat.messages.push(userMessage);
    currentChat.title = currentChat.messages.length === 1 ? buildChatTitle(content) : currentChat.title;
    touchChat(currentChat);
    ui.clearComposer();
    ui.clearReplyContext();
    persist();

    state.isTyping = true;
    state.requestController = new AbortController();
    render();

    try {
      const result = await requestChatCompletion({
        model: currentChat.selectedModel || DEFAULT_MODEL,
        messages: toApiMessages(currentChat.messages),
        metadata: {
          chatId: currentChat.id,
          messageIds: currentChat.messages.map((message) => ({
            id: message.id,
            role: message.role,
            replyTo: message.replyTo || null
          }))
        },
        signal: state.requestController.signal
      });

      const assistantMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: result.content,
        timestamp: new Date().toISOString(),
        replyTo: null,
        model: result.model
      };

      currentChat.messages.push(assistantMessage);
      touchChat(currentChat);
      persist();
      render();
    } catch (error) {
      if (error.name === 'AbortError') {
        ui.showToast('Generation stopped');
        render();
        return;
      }

      const assistantError = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: buildUserFacingError(error),
        timestamp: new Date().toISOString(),
        replyTo: null,
        isError: true
      };

      currentChat.messages.push(assistantError);
      touchChat(currentChat);
      persist();
      render();
      ui.showToast('Request failed');
    } finally {
      state.isTyping = false;
      state.requestController = null;
      render();
    }
  }

  function stopGenerating(options = {}) {
    if (!state.requestController) {
      return;
    }
    state.requestController.abort();
    state.isTyping = false;
    state.requestController = null;
    render();
    if (!options.silent) {
      ui.showToast('Stopping response...');
    }
  }

  function replyToMessage(messageId) {
    const currentChat = getCurrentChat();
    const message = currentChat?.messages.find((item) => item.id === messageId);
    if (!message) {
      return;
    }
    ui.setReplyContext(message);
    ui.focusComposer();
  }

  function clearReply() {
    ui.clearReplyContext();
  }

  async function copyMessage(messageId) {
    const currentChat = getCurrentChat();
    const message = currentChat?.messages.find((item) => item.id === messageId);
    if (!message) {
      return;
    }

    try {
      await navigator.clipboard.writeText(message.content);
      ui.showToast('Assistant reply copied');
    } catch {
      ui.showToast('Clipboard unavailable');
    }
  }

  function getCurrentChat() {
    return state.chats.find((chat) => chat.id === state.currentChatId) || null;
  }

  function persist() {
    state.chats.sort(sortChats);
    saveChats(state.chats);
    saveCurrentChatId(state.currentChatId);
  }
}

function sortChats(a, b) {
  return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
}

function touchChat(chat, updateTimestamp = true) {
  if (updateTimestamp) {
    chat.updatedAt = new Date().toISOString();
  }
}

function buildChatTitle(content) {
  return content.replace(/\s+/g, ' ').trim().slice(0, 42) || 'New chat';
}

function toApiMessages(messages) {
  return messages.map((message) => ({
    role: message.role,
    content: message.replyTo ? `${message.content}\n\n[Reply metadata linked in proxy payload.]` : message.content
  }));
}

function buildUserFacingError(error) {
  const status = Number(error?.status || 0);

  if (status === 429) {
    return 'OpenRouter is rate limiting this request right now. Please wait a moment and try again.';
  }

  if (status === 400) {
    return 'The request payload was rejected by the proxy or model. Try shortening the message or switching to another model.';
  }

  if (status >= 500) {
    return error.message || 'LemonBot could not get a valid response from the secure proxy. Check your backend logs and API key configuration.';
  }

  return error?.message || 'Something went wrong while contacting LemonBot. Please try again.';
}
