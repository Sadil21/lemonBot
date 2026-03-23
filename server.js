const express = require('express');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_URL = 'https://openrouter.ai/api/v1/chat/completions';
const OPENROUTER_SITE_URL = process.env.OPENROUTER_SITE_URL || process.env.SITE_URL || 'http://localhost:3000';
const OPENROUTER_SITE_NAME = process.env.OPENROUTER_SITE_NAME || 'LemonBot';
const ALLOWED_MODELS = new Set([
  'stepfun/step-3.5-flash:free',
  'nvidia/nemotron-3-super-120b-a12b:free',
  'arcee-ai/trinity-large-preview:free'
]);

app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname)));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, configured: Boolean(OPENROUTER_API_KEY) });
});

// OpenRouter requests are made here so the API key never reaches the browser.
app.post('/api/chat', async (req, res) => {
  if (!OPENROUTER_API_KEY) {
    return res.status(500).json({ error: 'OPENROUTER_API_KEY is not configured on the server.' });
  }

  const { model, messages, metadata } = req.body || {};

  if (!ALLOWED_MODELS.has(model)) {
    return res.status(400).json({ error: 'Unsupported model selection.' });
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    return res.status(400).json({ error: 'A non-empty messages array is required.' });
  }

  const normalizedMessages = messages
    .filter((message) => message && typeof message.role === 'string' && typeof message.content === 'string')
    .map((message) => ({
      role: message.role,
      content: message.content.trim()
    }))
    .filter((message) => message.content.length > 0);

  if (!normalizedMessages.length) {
    return res.status(400).json({ error: 'Messages must include readable text content.' });
  }

  try {
    const upstreamResponse = await fetch(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${OPENROUTER_API_KEY}`,
        'HTTP-Referer': OPENROUTER_SITE_URL,
        'X-OpenRouter-Title': OPENROUTER_SITE_NAME,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: normalizedMessages,
        metadata: sanitizeMetadata(metadata)
      })
    });

    const rawText = await upstreamResponse.text();
    const data = safeJsonParse(rawText);

    if (!upstreamResponse.ok) {
      const upstreamMessage = data?.error?.message || data?.message || rawText || 'OpenRouter request failed.';
      return res.status(upstreamResponse.status).json({ error: upstreamMessage });
    }

    const content = extractAssistantContent(data);
    if (!content) {
      return res.status(502).json({ error: 'OpenRouter returned an empty assistant response.' });
    }

    return res.json({
      id: data?.id || null,
      model: data?.model || model,
      content,
      usage: data?.usage || null,
      choices: Array.isArray(data?.choices) ? data.choices : []
    });
  } catch {
    return res.status(502).json({
      error: 'The LemonBot proxy could not reach OpenRouter. Verify your OPENROUTER_API_KEY, internet connection, and server environment.'
    });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`LemonBot server running at http://localhost:${PORT}`);
});

function extractAssistantContent(payload) {
  if (typeof payload?.choices?.[0]?.message?.content === 'string') {
    return payload.choices[0].message.content.trim();
  }

  if (Array.isArray(payload?.choices?.[0]?.message?.content)) {
    return payload.choices[0].message.content
      .map((item) => item?.text || item?.content || '')
      .join('')
      .trim();
  }

  return '';
}

function sanitizeMetadata(metadata) {
  if (!metadata || typeof metadata !== 'object') {
    return undefined;
  }

  return {
    chatId: typeof metadata.chatId === 'string' ? metadata.chatId : undefined,
    messageIds: Array.isArray(metadata.messageIds)
      ? metadata.messageIds.slice(0, 50).map((item) => ({
          id: typeof item?.id === 'string' ? item.id : undefined,
          role: typeof item?.role === 'string' ? item.role : undefined,
          replyTo: typeof item?.replyTo === 'string' ? item.replyTo : null
        }))
      : undefined
  };
}

function safeJsonParse(value) {
  if (!value) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}
