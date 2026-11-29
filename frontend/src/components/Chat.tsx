/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import toast, { Toaster } from 'react-hot-toast';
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
    rec.onerror = (event: any) => {
      setIsRecording(false);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        toast.error('Microphone access is blocked. Allow it in the browser settings.');
      } else if (event.error === 'no-speech') {
        toast('I did not hear anything. Try again.');
      } else if (event.error !== 'aborted') {
        toast.error('Voice input failed. You can type instead.');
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

  // Stop reading aloud when the chat closes.
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const startRecording = () => {
    if (!recognitionRef.current) {
      toast.error('Voice input works in Chrome, Edge and Safari. You can type instead.');
      return;
    }
    window.speechSynthesis?.cancel();
    try {
      setIsRecording(true);
      recognitionRef.current.start();
    } catch {
      setIsRecording(false);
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
          ➤
        </button>
        <button
          className={styles.voiceBtn}
          type="button"
          onClick={startRecording}
          disabled={isRecording || isLoading}
          aria-label={speechSupported ? 'Speak a message' : 'Voice input is not supported in this browser'}
          title={speechSupported ? 'Speak a message' : 'Voice input works in Chrome, Edge and Safari'}
        >
          🎤
        </button>
      </form>
    </div>
  );
};

export default Chat;
