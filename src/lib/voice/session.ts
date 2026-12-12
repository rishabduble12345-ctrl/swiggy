// Browsers only let a page speak and use the microphone after the person has tapped something. Switching voice mode on
// is that tap, so it leaves a note here; if the page is reloaded already in voice mode, there is no tap yet and the
// screen asks for one.
let gesture = false;
export const markGesture = () => { gesture = true; };
export const hadGesture = () => gesture;

type Recognizer = new () => {
  lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null;
  start: () => void; stop: () => void; abort: () => void;
};
export const getRecognizer = (): Recognizer | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: Recognizer; webkitSpeechRecognition?: Recognizer };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
export const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
