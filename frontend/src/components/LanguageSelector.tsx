import React, { useState, useEffect } from 'react';
import { GraduationCap, Bot, Target, MessageCircle } from 'lucide-react';
import styles from './LanguageSelector.module.css';
import saFlag from '../assets/flags/sa.svg';
import usFlag from '../assets/flags/us.svg';
import deFlag from '../assets/flags/de.svg';
import itFlag from '../assets/flags/it.svg';
import esFlag from '../assets/flags/es.svg';


interface LanguageSelectorProps {
  mode: 'learning' | 'assistant';
  onSelectLanguage: (language: string) => void;
  onBack?: () => void;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({ 
  mode, 
  onSelectLanguage, 
}) => {
  const [selectedLanguage, setSelectedLanguage] = useState<string>('');
  const [autoStartTimer, setAutoStartTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  const languages = [
    { name: 'Arabic', code: 'ar', flag: saFlag },
    { name: 'English', code: 'en', flag: usFlag },
    { name: 'German', code: 'de', flag: deFlag },
    { name: 'Italian', code: 'it', flag: itFlag },
    { name: 'Spanish', code: 'es', flag: esFlag },
  ];

  const handleLanguageSelect = (language: string) => {
    setSelectedLanguage(language);
    
    if (autoStartTimer) {
      clearTimeout(autoStartTimer);
    }
    
    const timer = setTimeout(() => {
      onSelectLanguage(language);
    }, 1000); 
    
    setAutoStartTimer(timer);
  };

  useEffect(() => {
    return () => {
      if (autoStartTimer) {
        clearTimeout(autoStartTimer);
      }
    };
  }, [autoStartTimer]);

  return (
    <div className={styles.container}>


      <div className={styles.content}>
        {/* Mode Indicator */}
        <div className={styles.modeIndicator}>
          <span className={styles.modeIcon}>
            {mode === 'learning' ? <GraduationCap size={20} strokeWidth={1.75} /> : <Bot size={20} strokeWidth={1.75} />}
          </span>
          <span>{mode === 'learning' ? 'Learning Mode' : 'Assistant Mode'}</span>
        </div>

        {/* Title */}
        <h1 className={styles.title}>
          Choose Your Language
        </h1>
        
        {/* Subtitle */}
        <p className={styles.subtitle}>
          Click on any language to start {mode === 'learning' ? 'learning' : 'chatting'} immediately
        </p>

        {/* Language Grid - 5 لغات فقط */}
        <div className={styles.languageGrid}>
          {languages.map(lang => (
            <div
              key={lang.code}
              onClick={() => handleLanguageSelect(lang.name)}
              className={`${styles.languageCard} ${selectedLanguage === lang.name ? styles.selected : ''}`}
            >
              <div className={styles.flagContainer}>
                <img className={styles.flagImg} src={lang.flag} alt="" draggable={false} />
              </div>
              <div>
                <h3 className={styles.languageName}>{lang.name}</h3>
                <p className={styles.languageCode}>{lang.code.toUpperCase()}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Show selected language info */}
        {selectedLanguage && (
          <div className={styles.selectedInfo}>
            <div className={styles.selectedInfoContent}>
              <div className={styles.selectedFlag}>
                <img className={styles.flagImg} src={languages.find(l => l.name === selectedLanguage)?.flag} alt="" draggable={false} />
              </div>
              <div className={styles.selectedText}>
                Starting in <span>1 second</span>...
              </div>
            </div>
          </div>
        )}

        {/* Mode Description */}
        <div className={styles.modeDescription}>
          <div className={styles.modeDescriptionTitle}>
            {mode === 'learning' ? <Target size={20} strokeWidth={1.75} /> : <MessageCircle size={20} strokeWidth={1.75} />}
            <span>Quick Start Guide</span>
          </div>
          <p className={styles.modeDescriptionText}>
            Just click on any language above to begin.
            {selectedLanguage && (
              <><br /><strong>Selected: {selectedLanguage}</strong> - Starting automatically...</>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

export default LanguageSelector;