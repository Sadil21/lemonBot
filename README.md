# LemonBot

LemonBot is a responsive AI chatbot web app with a premium lemon-inspired interface, persistent local chat history, and secure OpenRouter integration through a backend proxy.

## Features

- Responsive LemonBot UI for desktop and mobile with light and dark themes
- Local chat creation, rename, delete, search, and persistence with `localStorage`
- Secure OpenRouter chat completions via an Express proxy
- Per-chat model selection for:
  - `stepfun/step-3.5-flash:free`
  - `nvidia/nemotron-3-super-120b-a12b:free`
  - `arcee-ai/trinity-large-preview:free`
- Reply and copy actions for assistant messages
- Loading state, stop generating support, and friendly error handling
- GSAP-powered motion for welcome, drawer, messages, theme accents, and toasts
- Lightweight message rendering for paragraphs, line breaks, and fenced code blocks

## Tech Stack

- HTML
- CSS
- Tailwind CSS via CDN
- Vanilla JavaScript modules
- GSAP
- Node.js
- Express
- OpenRouter Chat Completions API

## Project Structure

- `index.html`: LemonBot app shell and responsive layout
- `styles.css`: custom theme tokens and shared styling
- `main.js`: frontend bootstrap
- `js/ui.js`: rendering, interactions, and request state UX
- `js/chats.js`: chat state, storage sync, and send flow orchestration
- `js/api.js`: frontend helper that calls the secure proxy
- `js/storage.js`: `localStorage` helpers for chats, theme, and selected model
- `js/theme.js`: theme persistence and toggling
- `js/animations.js`: GSAP helpers
- `server.js`: Express static server and OpenRouter proxy
- `.env.example`: example environment variable file

## How To Run

1. Install dependencies:
   `npm install`
2. Copy `.env.example` to `.env`
3. Set `OPENROUTER_API_KEY` in `.env`
4. Start LemonBot:
   `npm start`
5. Open [http://localhost:3000](http://localhost:3000)

## Environment Variables

Example `.env` usage:

```env
OPENROUTER_API_KEY=your_openrouter_api_key_here
PORT=3000
OPENROUTER_SITE_URL=http://localhost:3000
OPENROUTER_SITE_NAME=LemonBot
```

`OPENROUTER_API_KEY` is read only on the server by `server.js`. The browser never receives the secret.

## Why API Keys Must Not Live In localStorage, Cookies, Or Frontend Code

Browsers expose frontend JavaScript, storage, and cookies to anyone who can inspect the app or run injected scripts. If an OpenRouter key is stored in `localStorage`, `sessionStorage`, cookies, HTML, or shipped frontend bundles, it can be stolen and abused. LemonBot avoids that by sending frontend requests to `/api/chat`, while the Express proxy reads the key from environment variables on the server.

## Backend Proxy Notes

- The frontend sends `model`, `messages`, and lightweight metadata to `POST /api/chat`
- `server.js` forwards requests to `https://openrouter.ai/api/v1/chat/completions`
- The proxy sends these OpenRouter headers:
  - `Authorization: Bearer <OPENROUTER_API_KEY>`
  - `HTTP-Referer: <OPENROUTER_SITE_URL>`
  - `X-OpenRouter-Title: <OPENROUTER_SITE_NAME>`
  - `Content-Type: application/json`
- The proxy parses assistant text and returns a safe normalized payload to the browser
- Secrets are never logged or returned in API responses

## Static-Only Deployment vs Secure Deployment

A static-only deployment can host the LemonBot frontend as a visual demo, but it cannot safely call OpenRouter directly because that would expose the API key. Real AI usage requires a secure deployment with the Express proxy or another serverless backend that keeps `OPENROUTER_API_KEY` on the server.

## Deployment Suggestions

- Deploy the current Express version to Render, Railway, Fly.io, or a VPS
- If you later prefer serverless, move the proxy logic in `server.js` into a platform function while keeping the frontend API helper unchanged
- Set `OPENROUTER_API_KEY`, `PORT`, `OPENROUTER_SITE_URL`, and `OPENROUTER_SITE_NAME` through your hosting provider's environment variable settings

## Developer Notes

- OpenRouter requests are made in `server.js`
- The frontend proxy call lives in `js/api.js`
- Supported model options are validated in both `index.html` and `server.js`
- To add or swap models later, update the model selector in `index.html` and the allowlist in `server.js`
