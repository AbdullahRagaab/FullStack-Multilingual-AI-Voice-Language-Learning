# Multilingual AI Voice Language Learning

A web app for practicing a language by talking or typing to an AI. Pick a mode, pick a language, and chat. Your voice is turned into text by the browser, and the AI answer is read aloud.

**Live demo:** https://abdullah-multilingual.vercel.app

> The backend runs on a free Render instance. After some idle time the first message can take 20 to 30 seconds while it wakes up.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

## Features

- **Two modes.** *Learning* corrects your most important mistake and asks a follow-up question. *Assistant* is a relaxed conversation partner that does not correct you.
- **Five languages.** Arabic, English, German, Italian and Spanish.
- **Voice in and out.** Speech recognition and text-to-speech use the browser's built-in Web Speech API (no extra service). Voice input works in Chrome, Edge and Safari. Firefox has no speech recognition, so typing is the fallback.
- **AI answers** from Google Gemini through its OpenAI-compatible API (free tier). The model and endpoint can be changed with environment variables.
- **Saved conversations.** Messages are stored in MongoDB and come back after a refresh.
- **Responsive.** Works on phones and desktops.

## How identity works

There is no login. Each browser creates a random id the first time it opens the app and keeps it in `localStorage`. The server only returns conversations that belong to that id, so visitors do not see each other's chats. Clearing the browser data starts a fresh identity. This is meant for a demo, not for sensitive data.

## Tech stack

- **Frontend:** React, TypeScript, Vite, axios, react-hot-toast, CSS modules
- **Backend:** Node.js, Express 5, MongoDB with Mongoose, helmet, express-rate-limit, cors
- **AI:** Google Gemini (OpenAI-compatible endpoint)
- **Voice:** Web Speech API (SpeechRecognition and speechSynthesis)

## Run it locally

You need Node.js 18 or newer, a MongoDB database (local or Atlas) and an API key from [Google AI Studio](https://aistudio.google.com/apikey) (free).

```bash
# backend
cd backend
cp .env.example .env      # fill in MONGODB_URI and AI_API_KEY
npm install
npm run dev               # http://localhost:5000

# frontend (second terminal)
cd frontend
cp .env.example .env      # VITE_API_URL=http://localhost:5000
npm install
npm run dev               # http://localhost:5173
```

### Environment variables

| Variable | Where | Required | Purpose |
|----------|-------|----------|---------|
| `MONGODB_URI` | backend | yes | MongoDB connection string |
| `AI_API_KEY` | backend | yes | API key for the AI endpoint |
| `AI_BASE_URL` | backend | no | Any OpenAI-compatible endpoint (default: Gemini) |
| `AI_MODEL` | backend | no | Main model (default `gemini-flash-lite-latest`) |
| `AI_FALLBACK_MODEL` | backend | no | Used when the main model is busy (default `gemini-flash-latest`) |
| `CLIENT_URL` | backend | no | Extra allowed frontend origin(s), comma separated |
| `PORT` | backend | no | Default 5000 |
| `VITE_API_URL` | frontend | no | Backend URL (defaults to the hosted backend) |

## API

All routes are under `/api/conversation` and need the `X-Client-Id` header (the browser id).

| Method | Route | What it does |
|--------|-------|--------------|
| POST | `/send` | Send a message, get the AI answer. Body: `mode`, `language`, `message`, optional `conversationId` |
| GET | `/conversation/:id` | Read one of your conversations |
| GET | `/conversations/:userId` | List your conversations |
| PUT | `/conversation/:id/title` | Rename a conversation |
| DELETE | `/conversation/:id` | Delete a conversation |

Protection: CORS allowlist, helmet, a 15 messages per minute limit on `/send`, input validation, a 20 kb body limit. If the AI is unavailable the API answers `502` and saves nothing, so the app shows an error instead of a fake reply.

## Deployment

- **Backend (Render):** root directory `backend`, build command `npm install`, start command `npm start`. Set `MONGODB_URI` and `AI_API_KEY` in the environment settings.
- **Frontend (Vercel):** root directory `frontend`, framework Vite. Optionally set `VITE_API_URL`.

## Known limitations

- No user accounts (see "How identity works").
- Voice input needs a browser with SpeechRecognition (not Firefox) and a microphone permission.
- The AI runs on a free tier, so it can be slow or rate limited at busy times.
- No automated tests yet.

## License

MIT, see [LICENSE](LICENSE).

## Screenshots

<img width="1331" height="628" alt="Image" src="https://github.com/user-attachments/assets/bea0a5c3-391a-4e80-b7c5-8a1337a33c9f" />
<img width="1343" height="629" alt="Image" src="https://github.com/user-attachments/assets/a38c31e0-b838-443e-b166-4f1f0f67781a" />
<img width="1334" height="630" alt="Image" src="https://github.com/user-attachments/assets/6b91ebae-2fc0-4b82-99e9-c1457bb807b0" />
<img width="1357" height="629" alt="Image" src="https://github.com/user-attachments/assets/74fa0fa2-6ea0-4e1c-980f-bcb1dbb83c76" />
<img width="1358" height="633" alt="Image" src="https://github.com/user-attachments/assets/ec7e43f4-0769-4cb9-888c-f4630bd0c6b6" />
<img width="1359" height="632" alt="Image" src="https://github.com/user-attachments/assets/8afaf0ea-8934-4ace-9e48-093161058b82" />
<img width="1359" height="627" alt="Image" src="https://github.com/user-attachments/assets/d14c8b65-ee54-43ad-a756-e5a94efb1b38" />
<img width="1354" height="632" alt="Image" src="https://github.com/user-attachments/assets/686ac594-b43c-41b4-bbec-a94786e7cc4d" />

---
