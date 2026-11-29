/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import toast, { Toaster } from 'react-hot-toast';
import { SendHorizontal, Mic } from 'lucide-react';
import styles from './Chat.module.css';
import { API_URL } from '../lib/client';

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatProps {
  mode: 'learning' | 'assistant';
  language: string;
  userId: string;
}

const LANG_CODES: Record<string, string> = {
  Arabic: 'ar-SA',
  English: 'en-US',
  German: 'de-DE',
  Italian: 'it-IT',
  Spanish: 'es-ES',
};


const isInAppBrowser = () => /; wv\)|FBAN|FBAV|Instagram|Line\/|WhatsApp|Snapchat|MicroMessenger/i.test(navigator.userAgent);

// Turns a microphone failure into one clear message with steps. The user can tap the mic again, no reload needed.
async function explainMicFailure(err: any): Promise<string> {
  const name = err?.name || err?.error || '';
  if (isInAppBrowser()) {
    return 'This looks like an in-app browser (for example inside WhatsApp), which blocks the microphone. Tap the three dots and choose "Open in Chrome", then try again.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No microphone was found on this device. You can type instead.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'The microphone is in use by another app. Close that app and tap the mic again.';
  }
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'not-allowed' || name === 'service-not-allowed') {
    let state = '';
    try {
      state = (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state;
    } catch {
      /* permissions API not available */
    }
    if (state === 'denied') {
      return 'Microphone is blocked for this site. Tap the lock icon next to the address, open Permissions, set Microphone to Allow, then tap the mic again.';
    }
    return 'Chrome could not show the microphone permission prompt. Close any floating bubbles, screen recorders, blue-light or dimming overlays, then tap the mic again and choose Allow.';
  }
  return 'Voice input failed. Check your connection and tap the mic again, or type instead.';
}

const Chat: React.FC<ChatProps> = ({ mode, language, userId }) => {
  const storageKey = `conversation_${userId}_${mode}_${language}`;
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [speechSupported] = useState(
    () => 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window
  );
  const conversationIdRef = useRef<string | null>(localStorage.getItem(storageKey));
  const loadingRef = useRef(false);
  const recognitionRef = useRef<any>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const api = axios.create({ baseURL: `${API_URL}/api/conversation`, headers: { 'X-Client-Id': userId } });

  const speak = useCallback(
    (text: string) => {
      try {
        if ('speechSynthesis' in window) {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance(text);
          utterance.lang = LANG_CODES[language] || 'en-US';
          window.speechSynthesis.speak(utterance);
        }
      } catch {
        // Reading the answer aloud is optional. A speech error must never hide the answer.
      }
    },
    [language]
  );

  const sendMessage = useCallback(
    async (text: string) => {
      const message = text.trim();
      if (!message || loadingRef.current) return;
      loadingRef.current = true;
      setIsLoading(true);
      setMessages((prev) => [...prev, { role: 'user', content: message }]);
      setInput('');
      try {
        const { data } = await axios.post(
          `${API_URL}/api/conversation/send`,
          { userId, mode, language, message, conversationId: conversationIdRef.current },
          { headers: { 'X-Client-Id': userId }, timeout: 60000 }
        );
        if (data.conversationId) {
          conversationIdRef.current = data.conversationId;
          localStorage.setItem(storageKey, data.conversationId);
        }
        setMessages((prev) => [...prev, { role: 'assistant', content: data.response }]);
        speak(data.response);
      } catch (error: any) {
        // The server saves nothing when the AI fails, so the message goes back to the input to retry.
        setMessages((prev) => prev.slice(0, -1));
        setInput(message);
        if (error?.response?.status === 404) {
          conversationIdRef.current = null;
          localStorage.removeItem(storageKey);
        }
        const serverMessage = error?.response?.data?.error;
        toast.error(serverMessage || (error?.code === 'ECONNABORTED' ? 'The server took too long. Try again.' : 'Could not reach the server. Try again.'));
      } finally {
        loadingRef.current = false;
        setIsLoading(false);
      }
    },
    [userId, mode, language, storageKey, speak]
  );

  // Restore the saved conversation after a refresh.
  useEffect(() => {
    const id = conversationIdRef.current;
    if (!id) return;
    let cancelled = false;
    setIsHistoryLoading(true);
    api
      .get(`/conversation/${id}`)
      .then(({ data }) => {
        if (!cancelled) setMessages(data.messages.map((m: Message) => ({ role: m.role, content: m.content })));
      })
      .catch((error) => {
        if (error?.response?.status === 404) {
          conversationIdRef.current = null;
          localStorage.removeItem(storageKey);
        }
      })
      .finally(() => !cancelled && setIsHistoryLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Speech recognition (Chrome, Edge and Safari). Firefox has no support.
  useEffect(() => {
    if (!speechSupported) return;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = LANG_CODES[language] || 'en-US';
    rec.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      sendMessage(transcript);
    };
    rec.onerror = async (event: any) => {
      setIsRecording(false);
      if (event.error === 'no-speech') {
        toast('I did not hear anything. Try again.');
      } else if (event.error === 'network') {
        toast.error('Speech recognition could not reach the speech service. Check your internet and tap the mic again.', { duration: 7000 });
      } else if (event.error !== 'aborted') {
        toast.error(await explainMicFailure(event), { duration: 9000 });
      }
    };
    rec.onend = () => setIsRecording(false);
    recognitionRef.current = rec;
    return () => {
      rec.onresult = null;
      rec.onend = null;
      rec.onerror = null;
      try {
        rec.abort();
      } catch {
        /* not started */
      }
    };
  }, [language, speechSupported, sendMessage]);

  // Keep the chat exactly as tall as the visible screen (follows browser bars and the on-screen keyboard).
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    const update = () => root.style.setProperty('--app-height', `${Math.round(vv?.height ?? window.innerHeight)}px`);
    update();
    root.classList.add('chat-open');
    vv?.addEventListener('resize', update);
    window.addEventListener('resize', update);
    return () => {
      vv?.removeEventListener('resize', update);
      window.removeEventListener('resize', update);
      root.classList.remove('chat-open');
      root.style.removeProperty('--app-height');
    };
  }, []);

  // Stop reading aloud when the chat closes.
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const startRecording = async () => {
    if (isRecording) return;
    if (!recognitionRef.current) {
      toast.error(
        isInAppBrowser()
          ? 'This in-app browser does not support voice input. Open the site in Chrome.'
          : 'Voice input works in Chrome, Edge and Safari. You can type instead.',
        { duration: 7000 }
      );
      return;
    }
    window.speechSynthesis?.cancel();
    setIsRecording(true);
    try {
      // Ask for the microphone first. This shows the browser permission prompt and tells us exactly why it fails.
      if (navigator.mediaDevices?.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      }
      recognitionRef.current.start();
      // Safety net: never leave the mic button stuck if the browser never answers.
      window.setTimeout(() => setIsRecording(false), 20000);
    } catch (err: any) {
      setIsRecording(false);
      if (err?.name === 'InvalidStateError') return;
      toast.error(await explainMicFailure(err), { duration: 9000 });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className={styles.chat}>
      <Toaster />

      <div className={styles.messages} aria-live="polite">
        {isHistoryLoading && <div className={styles.status}>Loading your conversation...</div>}
        {!isHistoryLoading && messages.length === 0 && (
          <div className={styles.status}>
            {mode === 'learning' ? `Say or type something in ${language} to start your lesson.` : `Say or type something in ${language} to start chatting.`}
          </div>
        )}
        {messages.map((msg, index) => (
          <div key={index} className={`${styles.message} ${msg.role === 'user' ? styles.user : styles.assistant}`}>
            <div className={styles.bubble}>{msg.content}</div>
          </div>
        ))}
        {isLoading && (
          <div className={`${styles.message} ${styles.assistant}`}>
            <div className={styles.bubble}>
              <span className={styles.typing} aria-label="The AI is typing">
                <span />
                <span />
                <span />
              </span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <form className={styles.inputArea} onSubmit={handleSubmit}>
        <input
          className={styles.input}
          type="text"
          value={input}
          maxLength={1000}
          onChange={(e) => setInput(e.target.value)}
          placeholder={isRecording ? 'Listening...' : 'Type a message...'}
          aria-label="Message"
        />
        <button className={styles.sendBtn} type="submit" disabled={isLoading || !input.trim()} aria-label="Send message">
          <SendHorizontal size={20} strokeWidth={2} />
        </button>
        <button
          className={styles.voiceBtn}
          type="button"
          onClick={startRecording}
          disabled={isRecording || isLoading}
          aria-label={speechSupported ? 'Speak a message' : 'Voice input is not supported in this browser'}
          title={speechSupported ? 'Speak a message' : 'Voice input works in Chrome, Edge and Safari'}
        >
          <Mic size={20} strokeWidth={2} />
        </button>
      </form>
    </div>
  );
};

export default Chat;
