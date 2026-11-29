const axios = require('axios');

// Any OpenAI-compatible chat endpoint works. The defaults use the Google Gemini free tier.
const BASE_URL = process.env.AI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai';
const MODELS = [
  process.env.AI_MODEL || 'gemini-flash-lite-latest',
  process.env.AI_FALLBACK_MODEL || 'gemini-flash-latest',
].filter((m, i, all) => m && all.indexOf(m) === i);

class AiError extends Error {}

function isConfigured() {
  return Boolean(process.env.AI_API_KEY);
}

async function askAi(messages, { temperature = 0.7 } = {}) {
  if (!isConfigured()) throw new AiError('AI_API_KEY is not set');

  let lastError;
  for (const model of MODELS) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { data } = await axios.post(
          `${BASE_URL}/chat/completions`,
          { model, messages, temperature, max_tokens: 500 },
          {
            headers: { Authorization: `Bearer ${process.env.AI_API_KEY}`, 'Content-Type': 'application/json' },
            timeout: 30000,
          }
        );
        const text = data?.choices?.[0]?.message?.content;
        if (typeof text === 'string' && text.trim()) {
          // Remove invisible characters and markdown marks (the chat shows plain text). Punctuation is kept.
          return text.replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[*`]+/g, '').trim();
        }
        lastError = new AiError('Empty answer from the AI model');
        break;
      } catch (err) {
        lastError = err;
        const status = err.response?.status;
        // Retry the same model once on a temporary overload, otherwise move to the next model.
        if (status === 503 || status === 429 || !status) {
          await new Promise((r) => setTimeout(r, 700));
          continue;
        }
        break;
      }
    }
  }
  console.error('AI request failed:', lastError?.response?.status || lastError?.message);
  throw new AiError('The AI model is not available right now');
}

module.exports = { askAi, isConfigured, AiError };
