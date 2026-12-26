import { bnDictionary } from './bn';
import { enDictionary, type LocaleDictionary } from './en';

export type SupportedLocale = 'en' | 'bn';

export function getDictionary(locale: SupportedLocale = 'en'): LocaleDictionary {
  return locale === 'bn' ? bnDictionary : enDictionary;
}
