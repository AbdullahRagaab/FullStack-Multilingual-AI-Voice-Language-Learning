// The app has no login. Each browser creates a random id once and uses it as its private identity,
// so visitors no longer share one user and cannot read each other's conversations.
const KEY = 'ml_client_id';

export function getClientId(): string {
  let id = localStorage.getItem(KEY);
  if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) {
    id = (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}${Math.random().toString(36).slice(2)}0000`).replace(/-/g, '');
    localStorage.setItem(KEY, id);
  }
  return id;
}

export const API_URL: string =
  import.meta.env.VITE_API_URL || 'https://fullstack-multilingual-ai-voice-language.onrender.com';
