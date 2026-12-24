// The only place that knows which languages exist and which is the default.
import { en } from './strings/en.ts';
import { tr } from './strings/tr.ts';

export type Language = 'en' | 'tr';

export function languageOf(browser: string): Language {
  return browser === 'tr' || browser === 'tr-TR' ? 'tr' : 'en';
}

export function words(l: Language) {
  return { en, tr }[l];
}
