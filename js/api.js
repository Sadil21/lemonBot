export class ApiRequestError extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.details = details;
  }
}

// Frontend requests prefer the current origin, but can fall back to the local LemonBot proxy.
export async function requestChatCompletion({ model, messages, signal, metadata }) {
  const endpoints = getCandidateEndpoints();
  let lastNetworkError = null;
  let lastHttpError = null;

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ model, messages, metadata }),
        signal
      });

      if (response.status === 404 || response.status === 405) {
        lastHttpError = new ApiRequestError('The current origin does not expose the LemonBot proxy endpoint.', response.status);
        continue;
      }

      let payload = null;
      try {
        payload = await response.json();
      } catch {
        throw new ApiRequestError('The proxy returned an unreadable response. Please try again in a moment.', response.status || 502);
      }

      if (!response.ok) {
        throw new ApiRequestError(payload?.error || 'The proxy could not complete your request.', response.status, payload);
      }

      const assistantContent = extractAssistantContent(payload);
      if (!assistantContent) {
        throw new ApiRequestError('OpenRouter responded without assistant text. Try again or switch models.', 502, payload);
      }

      return {
        id: payload.id || crypto.randomUUID(),
        model: payload.model || model,
        content: assistantContent,
        usage: payload.usage || null,
        raw: payload
      };
    } catch (error) {
      if (error.name === 'AbortError') {
        throw error;
      }

      if (error instanceof ApiRequestError) {
        lastHttpError = error;
        if (error.status !== 404 && error.status !== 405) {
          throw error;
        }
        continue;
      }

      lastNetworkError = error;
    }
  }

  if (lastHttpError && !lastNetworkError) {
    throw lastHttpError;
  }

  const fromFile = window.location.protocol === 'file:';
  const message = fromFile
    ? 'LemonBot must be opened through a web server or use the local proxy fallback. Keep npm start running and refresh the page.'
    : 'LemonBot could not reach the secure proxy. Keep npm start running and open LemonBot from http://localhost:3000, or let the app fall back to that local proxy.';

  throw new ApiRequestError(message, 503, lastNetworkError);
}

function getCandidateEndpoints() {
  const endpoints = [];
  const seen = new Set();
  const add = (value) => {
    if (!value || seen.has(value)) {
      return;
    }
    seen.add(value);
    endpoints.push(value);
  };

  if (window.location.protocol.startsWith('http')) {
    add(new URL('/api/chat', window.location.origin).toString());
  }

  add('http://localhost:3000/api/chat');
  add('http://127.0.0.1:3000/api/chat');

  return endpoints;
}

function extractAssistantContent(payload) {
  if (typeof payload?.content === 'string' && payload.content.trim()) {
    return payload.content.trim();
  }

  const choiceMessage = payload?.choices?.[0]?.message;
  if (typeof choiceMessage?.content === 'string' && choiceMessage.content.trim()) {
    return choiceMessage.content.trim();
  }

  if (Array.isArray(choiceMessage?.content)) {
    const text = choiceMessage.content
      .map((item) => item?.text || item?.content || '')
      .join('')
      .trim();
    return text || null;
  }

  return null;
}
