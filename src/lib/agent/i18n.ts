// Language choice for assistant replies. Hindi is chosen when the message contains Devanagari script.
export type Lang = 'en' | 'hi';

export function detectLang(text: string): Lang {
  return /[ऀ-ॿ]/.test(text) ? 'hi' : 'en';
}
