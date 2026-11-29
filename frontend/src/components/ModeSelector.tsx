import React from 'react';
import { GraduationCap, Bot, ArrowRight, AudioLines, Globe, TrendingUp, Zap } from 'lucide-react';
import styles from './ModeSelector.module.css';

interface ModeSelectorProps {
  onSelectMode: (mode: 'learning' | 'assistant') => void;
}

const ModeSelector: React.FC<ModeSelectorProps> = ({ onSelectMode }) => {
  return (
    <div className={styles.container}>
      <h1 className={styles.title}>
        Multilingual AI
      </h1>
      
      <p className={styles.subtitle}>
        Choose your AI learning experience. Master languages through intelligent conversation and personalized guidance.
      </p>
      
      <div className={styles.buttonsContainer}>
        <button
          onClick={() => onSelectMode('learning')}
          className={`${styles.button} ${styles.learningButton}`}
        >
          <div className={styles.buttonContent}>
            <div className={styles.iconContainer}>
              <GraduationCap size={28} strokeWidth={1.75} />
            </div>
            <div className={styles.textContainer}>
              <div className={styles.buttonTitle}>Learning Mode</div>
              <div className={styles.buttonDescription}>
                Structured lessons with grammar and vocabulary
              </div>
            </div>
          </div>
          <ArrowRight className={styles.arrow} size={22} strokeWidth={2} />
        </button>
        
        <button
          onClick={() => onSelectMode('assistant')}
          className={`${styles.button} ${styles.assistantButton}`}
        >
          <div className={styles.buttonContent}>
            <div className={styles.iconContainer}>
              <Bot size={28} strokeWidth={1.75} />
            </div>
            <div className={styles.textContainer}>
              <div className={styles.buttonTitle}>Assistant Mode</div>
              <div className={styles.buttonDescription}>
                Natural conversation practice and cultural insights
              </div>
            </div>
          </div>
          <ArrowRight className={styles.arrow} size={22} strokeWidth={2} />
        </button>
      </div>
      
      <div className={styles.features}>
        <div className={styles.feature}>
          <AudioLines className={styles.featureIcon} size={26} strokeWidth={1.75} />
          <div className={styles.featureText}>Voice Recognition</div>
        </div>
        <div className={styles.feature}>
          <Globe className={styles.featureIcon} size={26} strokeWidth={1.75} />
          <div className={styles.featureText}>Multiple Languages</div>
        </div>
        <div className={styles.feature}>
          <TrendingUp className={styles.featureIcon} size={26} strokeWidth={1.75} />
          <div className={styles.featureText}>Progress Tracking</div>
        </div>
        <div className={styles.feature}>
          <Zap className={styles.featureIcon} size={26} strokeWidth={1.75} />
          <div className={styles.featureText}>Real-time Feedback</div>
        </div>
      </div>
      
      <div className={styles.footer}>
        <p>Switch modes anytime • Your conversations are saved automatically</p>
      </div>
    </div>
  );
};

export default ModeSelector;








