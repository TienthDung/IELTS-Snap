import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AllowedVoiceRate, SpeakCallbacks, VoiceStateSnapshot } from '../types';
import { voiceEngine } from '../services/voiceEngine';

interface VoiceContextValue extends VoiceStateSnapshot {
  setVoice: (voiceIdOrURI: string) => void;
  setRate: (rate: AllowedVoiceRate) => void;
  previewVoice: (sampleText?: string) => boolean;
  speakTerm: (text: string, callbacks?: SpeakCallbacks) => boolean;
  speakPassage: (text: string, callbacks?: SpeakCallbacks) => boolean;
  refreshVoices: () => void;
  stop: () => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export const VoiceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [snapshot, setSnapshot] = useState<VoiceStateSnapshot>(() => voiceEngine.getSnapshot());

  useEffect(() => {
    voiceEngine.refreshVoices();
    const unsubscribe = voiceEngine.onChange((next) => {
      setSnapshot(next);
    });
    return unsubscribe;
  }, []);

  const setVoice = useCallback((voiceIdOrURI: string) => {
    voiceEngine.setVoice(voiceIdOrURI);
  }, []);

  const setRate = useCallback((rate: AllowedVoiceRate) => {
    voiceEngine.setRate(rate);
  }, []);

  const previewVoice = useCallback((sampleText?: string) => {
    return voiceEngine.previewVoice(sampleText);
  }, []);

  const speakTerm = useCallback((text: string, callbacks?: SpeakCallbacks) => {
    return voiceEngine.speakTerm(text, callbacks);
  }, []);

  const speakPassage = useCallback((text: string, callbacks?: SpeakCallbacks) => {
    return voiceEngine.speakPassage(text, callbacks);
  }, []);

  const refreshVoices = useCallback(() => {
    voiceEngine.refreshVoices();
  }, []);

  const stop = useCallback(() => {
    voiceEngine.stop();
  }, []);

  return (
    <VoiceContext.Provider
      value={{
        ...snapshot,
        setVoice,
        setRate,
        previewVoice,
        speakTerm,
        speakPassage,
        refreshVoices,
        stop,
      }}
    >
      {children}
    </VoiceContext.Provider>
  );
};

export function useVoice(): VoiceContextValue {
  const ctx = useContext(VoiceContext);
  if (!ctx) throw new Error('useVoice must be used within VoiceProvider');
  return ctx;
}
