// Speak instead of type, with Apple's speech recogniser biased towards skincare words and brand names
// (so "CeraVe" isn't heard as "Ferrari"). Loaded optionally, so a build without the native module
// simply hides the mic button.
import { requireOptionalNativeModule } from 'expo-modules-core';
import { useEffect, useRef, useState } from 'react';

import { lang, tr, type Lang } from '@/i18n';
import { SPEECH_WORDS, tidySpeech } from '@/voice/words';

/** Speech recognition follows the app's language. */
const SPEECH_LOCALE: Record<Lang, string> = {
  en: 'en-US',
  es: 'es-ES',
  fr: 'fr-FR',
  de: 'de-DE',
  pt: 'pt-BR',
  hi: 'hi-IN',
  ja: 'ja-JP',
  zh: 'zh-CN',
  ko: 'ko-KR',
  ar: 'ar-SA',
  pl: 'pl-PL',
};

type Result = { isFinal: boolean; results: { transcript: string }[] };
type SpeechApi = {
  isRecognitionAvailable(): boolean;
  requestPermissionsAsync(): Promise<{ granted: boolean }>;
  start(options: Record<string, unknown>): void;
  stop(): void;
  abort(): void;
  addListener(event: string, fn: (e: never) => void): { remove(): void };
};

const Native = requireOptionalNativeModule<SpeechApi>('ExpoSpeechRecognition');

/** True when this build can listen (the native module is in and the recogniser is available). */
export const canListen = () => {
  try {
    return !!Native?.isRecognitionAvailable();
  } catch {
    return false;
  }
};

/**
 * Listen and stream text back. `onText` gets everything heard so far in this session (replace, don't
 * append). Tap start again after it ends to keep going.
 */
export function useListen(onText: (text: string, final: boolean) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cb = useRef(onText);
  useEffect(() => {
    cb.current = onText;
  }, [onText]);

  useEffect(() => {
    if (!Native) return;
    const subs = [
      Native.addListener('result', (e: Result) => {
        const t = e.results[0]?.transcript;
        if (t) cb.current(tidySpeech(t), e.isFinal);
      }),
      Native.addListener('end', () => setListening(false)),
      Native.addListener('error', (e: { error: string; message?: string }) => {
        setListening(false);
        if (e.error !== 'aborted' && e.error !== 'no-speech') setError(e.message ?? 'Couldn’t hear that. Try again.');
      }),
    ];
    return () => {
      subs.forEach((s) => s.remove());
      try {
        Native.abort();
      } catch {}
    };
  }, []);

  const start = async () => {
    if (!Native) return;
    setError(null);
    const p = await Native.requestPermissionsAsync();
    if (!p.granted) {
      setError(tr('Turn on Microphone and Speech Recognition for Daily Ritual in Settings to talk.'));
      return;
    }
    Native.start({
      lang: SPEECH_LOCALE[lang()],
      interimResults: true,
      continuous: true,
      addsPunctuation: true,
      iosTaskHint: 'dictation',
      contextualStrings: SPEECH_WORDS,
    });
    setListening(true);
  };
  const stop = () => {
    try {
      Native?.stop();
    } catch {}
    setListening(false);
  };
  return { available: !!Native, listening, error, start, stop };
}
