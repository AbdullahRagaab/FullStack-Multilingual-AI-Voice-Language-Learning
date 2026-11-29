import { useState, useEffect } from 'react';
import ModeSelector from './components/ModeSelector';
import LanguageSelector from './components/LanguageSelector';
import Chat from './components/Chat';
import BackButton from './components/BackButton'; 
import { getClientId } from './lib/client';
import './App.css';

type Step = 'mode' | 'language' | 'chat';
type Mode = 'learning' | 'assistant';
interface Screen {
  step: Step;
  mode: Mode;
  language: string;
}

const isScreen = (value: unknown): value is Screen => {
  const v = value as Screen | null;
  return !!v && ['mode', 'language', 'chat'].includes(v.step) && typeof v.language === 'string';
};

function App() {
  const [screen, setScreen] = useState<Screen>({ step: 'mode', mode: 'learning', language: '' });
  const { step, mode, language } = screen;

  // Every screen is a browser history entry, so the phone back button, the browser back button and the
  // on-screen arrow all do the same thing.
  useEffect(() => {
    window.history.replaceState(screen, '');
    const onPopState = (event: PopStateEvent) => {
      setScreen(isScreen(event.state) ? event.state : { step: 'mode', mode: 'learning', language: '' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = (next: Screen) => {
    window.history.pushState(next, '');
    setScreen(next);
  };

  const handleSelectMode = (selectedMode: Mode) => go({ step: 'language', mode: selectedMode, language: '' });

  const handleSelectLanguage = (selectedLanguage: string) => go({ step: 'chat', mode, language: selectedLanguage });

  const handleBack = () => {
    if (window.history.state && isScreen(window.history.state) && window.history.state.step !== 'mode') {
      window.history.back();
    } else {
      setScreen(step === 'chat' ? { ...screen, step: 'language' } : { step: 'mode', mode, language: '' });
    }
  };

  return (
    <div className="app">
      {step !== 'mode' && (
        <BackButton 
          onClick={handleBack}
          label={step === 'chat' ? 'Back to Language' : 'Back to Mode'}
          className="primary"
        />
      )}
      {step === 'mode' && <ModeSelector onSelectMode={handleSelectMode} />}
      {step === 'language' && <LanguageSelector mode={mode} onSelectLanguage={handleSelectLanguage} />}
      {step === 'chat' && <Chat mode={mode} language={language} userId={getClientId()} />}
    </div>
  );
}

export default App;
