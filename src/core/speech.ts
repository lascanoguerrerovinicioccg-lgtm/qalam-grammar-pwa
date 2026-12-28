import type { LangCode } from '../types';

export function speak(text: string, lang: LangCode, rate = 0.95): void {
  if (!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  const desired = lang === 'arz' ? ['ar-EG', 'ar-SA', 'ar'] : lang === 'pt-BR' ? ['pt-BR', 'pt'] : ['en-US', 'en-GB', 'en'];
  const voices = window.speechSynthesis.getVoices();
  const match = desired.map((code) => voices.find((v) => v.lang.toLowerCase().startsWith(code.toLowerCase()))).find(Boolean);
  if (match) utter.voice = match;
  utter.lang = desired[0];
  utter.rate = rate;
  window.speechSynthesis.speak(utter);
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechCtor | null {
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isVoiceInputSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function listenOnce(
  lang: LangCode,
  onTranscript: (text: string) => void,
  onDone: () => void
): (() => void) | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = lang === 'arz' ? 'ar-EG' : lang;
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (ev) => {
    const t = ev.results?.[0]?.[0]?.transcript ?? '';
    if (t) onTranscript(t);
  };
  rec.onerror = () => onDone();
  rec.onend = () => onDone();
  rec.start();
  return () => rec.stop();
}
